import { project } from "@repo/config";
import type { Api } from "grammy";
import { Composer, GrammyError, InlineKeyboard } from "grammy";
import type { BotContext } from "../../context";
import { copy, langOf } from "../../copy";
import {
  type Account,
  db,
  type Group,
  isStaffAccount,
  group as loadGroup,
  whoami,
} from "../../db";
import { connectPage, rulesPage } from "../../links";
import { recordMembership } from "../../membership";

/**
 * Join requests to a connected group ("Approve new members" on the invite
 * link). With BotFather's Guard mode, Telegram asks the bot first: a linked
 * member's account is approved at once, and everyone else is queued for the
 * group's admins in Telegram's own request list, with a private note
 * inviting them to link (the moment they do, they're let in). A linked
 * account that isn't a member's (a partner's guest or team) waits for the
 * admins too. Welcome messages, anti-spam, restrictions and bans are
 * Telegram's own (group settings and admin tools), not the bot's.
 *
 * A staff group (/audience staff, the Diwan group) lets in only linked
 * accounts that hold a Society role: a member without one, or anyone not
 * linked, waits for the group's admins, and linking later lets in only
 * those who hold a role.
 */
export const joins = new Composer<BotContext>();

// Requests waiting for an admin, so linking later can let the person in.
const waiting = () => db().schema("api").from("telegram_members");

const forget = (chatId: number, telegramId: number) =>
  waiting().delete().eq("chat_id", chatId).eq("telegram_id", telegramId);

const approve = async (api: Api, chatId: number, telegramId: number) => {
  try {
    await api.approveChatJoinRequest(chatId, telegramId);
  } catch (error) {
    // Already handled by an admin, or the person withdrew the request.
    if (!(error instanceof GrammyError && error.error_code === 400)) {
      throw error;
    }
  }
  await Promise.all([
    forget(chatId, telegramId),
    recordMembership(chatId, telegramId, "member"),
  ]);
};

/** Whether this linked person may come straight in. */
const mayEnter = (group: Group, telegramId: number, me: Account) =>
  group.audience === "staff"
    ? isStaffAccount(telegramId)
    : Promise.resolve(me.member);

joins.on("chat_join_request", async (ctx) => {
  const request = ctx.chatJoinRequest;
  const person = request.from;
  const [group, me] = await Promise.all([
    loadGroup(request.chat.id),
    whoami(person.id),
  ]);
  // Guard mode: Telegram waits up to 10 seconds for the bot's answer.
  const answer = (result: "approve" | "queue") =>
    request.query_id
      ? ctx.api.answerChatJoinRequestQuery(request.query_id, result)
      : null;
  if (!group) {
    await answer("queue");
    return;
  }
  if (me && (await mayEnter(group, person.id, me))) {
    if (request.query_id) {
      await answer("approve");
      await recordMembership(group.chat_id, person.id, "member");
    } else {
      await approve(ctx.api, group.chat_id, person.id);
    }
    return;
  }
  await answer("queue");
  await waiting().upsert(
    { chat_id: group.chat_id, telegram_id: person.id, verified_at: null },
    { onConflict: "chat_id,telegram_id" }
  );
  const lang = langOf(person.language_code);
  const t = copy[lang];
  const title = request.chat.title ?? project.shortName;
  let note = me ? t.joinMembersOnly(title) : t.joinWaiting(title);
  if (group.audience === "staff") {
    note = me ? t.joinStaffOnly(title) : t.joinStaffWaiting(title);
  }
  // Bots may write to someone who asked to join, even before /start.
  await ctx.api
    .sendMessage(request.user_chat_id, note, {
      // A linked account has nothing left to link.
      reply_markup: me
        ? undefined
        : new InlineKeyboard().url(t.buttons.link, connectPage(lang)),
    })
    .catch(() => undefined);
});

/** After someone links their account: approve their waiting requests. */
export const admitPending = async (api: Api, telegramId: number) => {
  const [{ data: rows }, me] = await Promise.all([
    waiting().select("chat_id").eq("telegram_id", telegramId),
    whoami(telegramId),
  ]);
  if (!me) {
    return;
  }
  await Promise.all(
    (rows ?? []).map(async ({ chat_id }) => {
      const group = await loadGroup(chat_id);
      // Admins decide for anyone who may not come straight in.
      if (group && !(await mayEnter(group, telegramId, me))) {
        return;
      }
      await approve(api, chat_id, telegramId);
    })
  );
};

// Added to a group that isn't connected yet: say how to connect it.
// Someone left the group or was removed: their row for it goes (audit D5),
// so nothing about them stays once they are gone.
joins.on("chat_member", async (ctx) => {
  const update = ctx.chatMember;
  const person = update.new_chat_member.user;
  // The membership record follows every change (lib/api/bot/membership.ts).
  const member = update.new_chat_member;
  if (!person.is_bot) {
    await recordMembership(
      update.chat.id,
      person.id,
      member.status === "restricted" && !member.is_member ? null : member.status
    );
  }
  if (["left", "kicked"].includes(member.status)) {
    await forget(update.chat.id, person.id);
    return;
  }
  const joined =
    ["left", "kicked"].includes(update.old_chat_member.status) &&
    update.new_chat_member.status === "member" &&
    !person.is_bot;
  if (joined) {
    await greetNewMember(ctx.api, update.chat.id, person);
  }
});

/**
 * Someone new in the members' group (decisions.md: Send Welcome Messages, a
 * welcome to each new member in their own language): a linked member gets
 * Hudhud's welcome in their chat, with the Code of Conduct. Nobody else
 * gets a notice at the door: Hudhud lets in only linked members, and
 * anyone an admin lets in by hand gets the notice at their first post
 * (removals.ts).
 */
const greetNewMember = async (
  api: Api,
  chatId: number,
  person: { first_name: string; id: number; language_code?: string }
) => {
  const group = await loadGroup(chatId);
  if (group?.audience !== "members") {
    return;
  }
  const me = await whoami(person.id);
  if (!me?.member) {
    return;
  }
  const t = copy[me.locale];
  await api
    .sendMessage(person.id, t.welcome(person.first_name), {
      reply_markup: new InlineKeyboard().url(
        t.buttons.rules,
        rulesPage(me.locale)
      ),
    })
    .catch(() => undefined);
};

joins.on("my_chat_member", async (ctx) => {
  const update = ctx.myChatMember;
  const added =
    ["left", "kicked"].includes(update.old_chat_member.status) &&
    ["member", "administrator"].includes(update.new_chat_member.status);
  if (
    !added ||
    update.chat.type === "private" ||
    update.chat.type === "channel"
  ) {
    return;
  }
  if (!(await loadGroup(update.chat.id))) {
    await ctx.api
      .sendMessage(update.chat.id, copy.en.notConnected)
      .catch(() => undefined);
  }
});
