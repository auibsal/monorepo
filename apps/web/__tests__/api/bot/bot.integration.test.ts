// @vitest-environment node
/**
 * The bot end to end against a local stack, with Telegram replaced by a
 * recorder: linking, RSVP through the member's own rules, the daily word,
 * connecting a group, its topics (set in the Diwan), the scheduled posts and a join request.
 * Needs: SUPABASE_INTEGRATION=1 API_URL=… PUBLISHABLE_KEY=… SECRET_KEY=…
 */
import { createHash } from "node:crypto";
import { inBrand } from "@repo/config";
import type { Database } from "@repo/database";
import { createClient } from "@supabase/supabase-js";
import type { Update } from "grammy/types";
import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";

vi.mock("server-only", () => ({}));
process.env.SKIP_ENV_VALIDATION = "true";

const url = process.env.API_URL ?? "http://127.0.0.1:54321";
const publishableKey = process.env.PUBLISHABLE_KEY ?? "";
const secretKey = process.env.SECRET_KEY ?? "";
const enabled = Boolean(
  process.env.SUPABASE_INTEGRATION && publishableKey && secretKey
);

const loadBot = async () =>
  (await import("@/lib/api/bot/bot")).createBot(
    `123456:${"A".repeat(35)}`,
    "sal_test_bot"
  );

interface Call {
  method: string;
  payload: Record<string, unknown>;
}

describe.skipIf(!enabled)("Hudhud", () => {
  const stamp = Date.now();
  const tgUser = 700_000_000 + (stamp % 1_000_000);
  const stranger = tgUser + 1;
  const chatId = -1_000_000_000_000 - (stamp % 1_000_000);
  const email = `tg${stamp}@auib.edu.iq`;
  const password = "integration-test-1";
  const admin = createClient<Database>(url, secretKey || "skipped", {
    auth: { persistSession: false },
  });
  const calls: Call[] = [];
  let userId = "";
  let eventId = "";
  let messageId = 1;
  // Imported after the environment is set.
  let bot: Awaited<ReturnType<typeof loadBot>>;
  let runFeeds: (
    api: unknown,
    username: string,
    now?: Date
  ) => Promise<{ posted: number }>;

  const fake = (method: string, payload: Record<string, unknown>) => {
    if (method === "getChatMember") {
      return {
        status: payload.user_id === tgUser ? "creator" : "member",
        user: { first_name: "X", id: payload.user_id, is_bot: false },
      };
    }
    if (method.startsWith("send") || method.startsWith("edit")) {
      messageId += 1;
      return {
        chat: { id: payload.chat_id, type: "private" },
        date: 0,
        message_id: messageId,
        text: payload.text,
      };
    }
    return true;
  };

  const from = (id: number) => ({
    first_name: "Noor",
    id,
    is_bot: false,
    language_code: "en",
  });
  let updateId = 1;
  const message = (
    text: string,
    options: { chat?: number; thread?: number; user?: number } = {}
  ): Update => {
    const user = options.user ?? tgUser;
    const chat = options.chat ?? user;
    updateId += 1;
    const isCommand = text.startsWith("/");
    return {
      message: {
        chat:
          chat < 0
            ? { id: chat, is_forum: true, title: "SAL", type: "supergroup" }
            : { first_name: "Noor", id: chat, type: "private" },
        date: Math.floor(Date.now() / 1000),
        entities: isCommand
          ? [
              {
                length: text.split(" ")[0]?.length ?? 0,
                offset: 0,
                type: "bot_command",
              },
            ]
          : undefined,
        from: from(user),
        is_topic_message: options.thread ? true : undefined,
        message_id: updateId,
        message_thread_id: options.thread,
        text,
      },
      update_id: updateId,
    } as Update;
  };
  const press = (data: string, user = tgUser): Update => {
    updateId += 1;
    return {
      callback_query: {
        chat_instance: "1",
        data,
        from: from(user),
        id: String(updateId),
        message: {
          chat: { first_name: "Noor", id: user, type: "private" },
          date: 0,
          message_id: 1,
          text: "…",
        },
      },
      update_id: updateId,
    } as Update;
  };
  const sent = (method = "sendMessage") =>
    calls.filter((call) => call.method === method);
  const lastText = () => String(sent().at(-1)?.payload.text ?? "");

  beforeAll(async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = url;
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = publishableKey;
    process.env.SUPABASE_SECRET_KEY = secretKey;
    bot = await loadBot();
    ({ runFeeds } = (await import("@/lib/api/bot/feeds")) as never);
    bot.api.config.use(((
      _prev: unknown,
      method: string,
      payload: Record<string, unknown>
    ) => {
      calls.push({ method, payload });
      return Promise.resolve({ ok: true, result: fake(method, payload) });
    }) as never);

    const { data: created, error } = await admin.auth.admin.createUser({
      email,
      email_confirm: true,
      password,
      user_metadata: { full_name_en: "Noor Integration" },
    });
    expect(error).toBeNull();
    userId = created.user?.id ?? "";
    await admin.schema("api").from("memberships").insert({ user_id: userId });
    const { data: event } = await admin
      .schema("api")
      .from("events")
      .insert({
        capacity: 5,
        slug: `tg-${stamp}`,
        starts_at: new Date(Date.now() + 2 * 86_400_000).toISOString(),
        status: "published",
        title_ar: "أمسية",
        title_en: `Telegram Evening ${stamp}`,
      })
      .select("id")
      .single();
    eventId = event?.id ?? "";
  });

  afterAll(async () => {
    if (!enabled) {
      return;
    }
    await admin
      .schema("api")
      .from("telegram_groups_all")
      .delete()
      .eq("chat_id", chatId);
    await admin.schema("api").from("events").delete().eq("id", eventId);
    await admin.auth.admin.deleteUser(userId);
  });

  test("links an account with the code from the Diwan", async () => {
    const member = createClient<Database>(url, publishableKey, {
      auth: { persistSession: false },
    });
    await member.auth.signInWithPassword({ email, password });
    const { data: code } = await member.schema("api").rpc("telegram_link_code");
    await bot.handleUpdate(message(`/start link_${code}`));
    expect(lastText()).toContain("Linked");
    const { data: link } = await admin
      .schema("api")
      .from("telegram_accounts")
      .select("user_id")
      .eq("telegram_id", tgUser)
      .single();
    expect(link?.user_id).toBe(userId);

    await bot.handleUpdate(message(`/start link_${code}`));
    expect(lastText()).toContain("expired or was already used");
  });

  test("sends the daily word to a member who turned it on, once", async () => {
    await bot.handleUpdate(press("pref:daily_word:on"));
    expect(String(sent("answerCallbackQuery").at(-1)?.payload.text)).toContain(
      "9:00 a.m."
    );
    const morning = new Date();
    morning.setUTCHours(6, 0, 0, 0);
    const before = sent().length;
    await runFeeds(bot.api, "sal_test_bot", morning);
    await runFeeds(bot.api, "sal_test_bot", morning);
    const words = sent()
      .slice(before)
      .filter((call) => call.payload.chat_id === tgUser);
    expect(words).toHaveLength(1);
    expect(String(words[0]?.payload.text)).toContain("Word No.");
    await bot.handleUpdate(press("pref:daily_word:off"));
  });

  test("lists events and RSVPs as the member", async () => {
    await bot.handleUpdate(message("/events"));
    expect(lastText()).toContain(`Telegram Evening ${stamp}`);

    await bot.handleUpdate(press(`rsvp:${eventId}`));
    expect(String(sent("answerCallbackQuery").at(-1)?.payload.text)).toContain(
      "You're in"
    );
    const { data: rsvp } = await admin
      .schema("api")
      .from("rsvps")
      .select("status")
      .eq("event_id", eventId)
      .eq("user_id", userId)
      .single();
    expect(rsvp?.status).toBe("confirmed");
    expect(String(sent("editMessageText").at(-1)?.payload.text)).toContain(
      "You have a place."
    );

    await bot.handleUpdate(press(`rsvp:${eventId}`, stranger));
    expect(lastText()).toContain(inBrand("Link your SAL account first"));
  });

  test("opens the daily word as a Mini App", async () => {
    await bot.handleUpdate(message("/word"));
    expect(JSON.stringify(sent().at(-1)?.payload.reply_markup)).toContain(
      "https://auibsal.org/qirtas/games/word"
    );
  });

  test("connects a group, sets a topic and posts there once", async () => {
    const code = "c".repeat(32);
    await admin
      .schema("api")
      .from("telegram_codes")
      .insert({
        code_hash: createHash("sha256").update(code).digest("hex"),
        purpose: "group",
        user_id: userId,
      });
    await bot.handleUpdate(message(`/setup ${code}`, { chat: chatId }));
    expect(lastText()).toContain("Connected");
    expect(sent("deleteMessage").length).toBeGreaterThan(0);

    // Topics are chosen in the Diwan (Media → Channels), not in the chat.
    await admin
      .schema("api")
      .from("telegram_groups_all")
      .update({ topics: { events: 5 } })
      .eq("chat_id", chatId);

    const before = sent().length;
    await runFeeds(bot.api, "sal_test_bot");
    const posts = sent()
      .slice(before)
      .filter((call) => call.payload.chat_id === chatId);
    expect(
      posts.some((call) =>
        String(call.payload.text).includes(`Telegram Evening ${stamp}`)
      )
    ).toBe(true);
    expect(posts.every((call) => call.payload.message_thread_id === 5)).toBe(
      true
    );

    const again = sent().length;
    await runFeeds(bot.api, "sal_test_bot");
    expect(
      sent()
        .slice(again)
        .filter((call) =>
          String(call.payload.text).includes(`Telegram Evening ${stamp}`)
        )
    ).toHaveLength(0);
  });

  const joinRequest = (user: number, queryId?: string): Update => {
    updateId += 1;
    return {
      chat_join_request: {
        chat: { id: chatId, title: "SAL", type: "supergroup" },
        date: 0,
        from: from(user),
        query_id: queryId,
        user_chat_id: user,
      },
      update_id: updateId,
    } as Update;
  };
  const guardAnswer = () =>
    sent("answerChatJoinRequestQuery").at(-1)?.payload.result;

  test("lets linked members in and leaves strangers to the admins", async () => {
    await bot.handleUpdate(joinRequest(tgUser, "q1"));
    expect(guardAnswer()).toBe("approve");

    await bot.handleUpdate(joinRequest(stranger, "q2"));
    expect(guardAnswer()).toBe("queue");
    const note = sent().at(-1);
    expect(note?.payload.chat_id).toBe(stranger);
    expect(String(note?.payload.text)).toContain("An admin will look");

    // Without Guard mode a linked member is approved directly.
    await bot.handleUpdate(joinRequest(tgUser));
    expect(sent("approveChatJoinRequest").at(-1)?.payload.user_id).toBe(tgUser);
  });

  test("warns an unlinked person in the members' group, then removes them a week on", async () => {
    const { runRemovals } = await import(
      "@/lib/api/bot/features/group/removals"
    );
    const before = sent().length;
    // A linked member talks freely.
    await bot.handleUpdate(
      message("Hello all", { chat: chatId, user: tgUser })
    );
    expect(sent().slice(before)).toHaveLength(0);

    await bot.handleUpdate(
      message("Hello all", { chat: chatId, thread: 5, user: stranger })
    );
    // The notice goes to them privately, not to the group.
    const warning = sent().at(-1);
    expect(String(warning?.payload.text)).toContain("within a week");
    expect(warning?.payload.chat_id).toBe(stranger);
    // Once only.
    const once = sent().length;
    await bot.handleUpdate(message("Again", { chat: chatId, user: stranger }));
    expect(sent().length).toBe(once);

    // Not yet a week: nobody is removed.
    expect(await runRemovals(bot.api as never)).toBe(0);
    await admin
      .schema("api")
      .from("telegram_members")
      .update({
        warned_at: new Date(Date.now() - 8 * 86_400_000).toISOString(),
      })
      .eq("chat_id", chatId)
      .eq("telegram_id", stranger);
    expect(await runRemovals(bot.api as never)).toBe(1);
    expect(sent("banChatMember").at(-1)?.payload.user_id).toBe(stranger);
    expect(sent("unbanChatMember").at(-1)?.payload.user_id).toBe(stranger);
  });

  test("in the Diwan group, lets in only officers and posts the brief", async () => {
    // Who a group is for is set in the Diwan (Media → Channels).
    const audience = (value: "members" | "staff") =>
      admin
        .schema("api")
        .from("telegram_groups_all")
        .update({ audience: value })
        .eq("chat_id", chatId);
    await audience("staff");

    // A linked member without a Society role waits for the admins.
    await bot.handleUpdate(joinRequest(tgUser, "q3"));
    expect(guardAnswer()).toBe("queue");
    expect(String(sent().at(-1)?.payload.text)).toContain(
      "is for the Society's officers"
    );

    // The morning brief, once a day, from 8:00 AM in Baghdad.
    const morning = new Date();
    morning.setUTCHours(6, 0, 0, 0);
    const before = sent().length;
    await runFeeds(bot.api, "sal_test_bot", morning);
    await runFeeds(bot.api, "sal_test_bot", morning);
    const briefs = sent()
      .slice(before)
      .filter(
        (call) =>
          call.payload.chat_id === chatId &&
          String(call.payload.text).includes("Good morning")
      );
    expect(briefs).toHaveLength(1);
    expect(String(briefs[0]?.payload.text)).toContain("Waiting in the Diwan");

    await audience("members");
  });

  test("answers a guest mention with the matching event", async () => {
    updateId += 1;
    await bot.handleUpdate({
      guest_message: {
        chat: { id: -42, title: "Elsewhere", type: "group" },
        date: 0,
        from: from(stranger),
        guest_query_id: "g1",
        message_id: updateId,
        text: `@sal_test_bot Telegram Evening ${stamp}`,
      },
      update_id: updateId,
    } as Update);
    const answer = sent("answerGuestQuery").at(-1);
    expect(answer?.payload.guest_query_id).toBe("g1");
    expect(JSON.stringify(answer?.payload.result)).toContain(
      `Telegram Evening ${stamp}`
    );
  });

  test("greets a member who linked with Telegram's login", async () => {
    const { greetLinked } = await import("@/lib/api/bot/features/account");
    await greetLinked(bot.api, tgUser);
    const greeting = sent("sendMessage").at(-1);
    expect(greeting?.payload.chat_id).toBe(tgUser);
    expect(String(greeting?.payload.text)).toContain("Linked");
  });
});
