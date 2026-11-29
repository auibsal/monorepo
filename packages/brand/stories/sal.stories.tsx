import { BrandLogo } from "@repo/brand/components/brand-logo";
import {
  CampusPartners,
  CoSponsoredBy,
  ThanksTo,
} from "@repo/brand/components/sal/acknowledgment";
import { SalCard } from "@repo/brand/components/sal/card";
import { Certificate } from "@repo/brand/components/sal/certificate";
import { DocumentFooter } from "@repo/brand/components/sal/document-footer";
import { DocumentHeader } from "@repo/brand/components/sal/document-header";
import {
  EmailSignature,
  emailSignatureText,
} from "@repo/brand/components/sal/email-signature";
import { FormHeader } from "@repo/brand/components/sal/form-header";
import { FormField, FormPage } from "@repo/brand/components/sal/form-page";
import { Letter } from "@repo/brand/components/sal/letter";
import { MembershipCard } from "@repo/brand/components/sal/membership-card";
import { SectionHead } from "@repo/brand/components/sal/section-head";
import { Shelf } from "@repo/brand/components/sal/shelf";
import { SignatureScript } from "@repo/brand/components/sal/signature-script";
import { inBrand } from "@repo/config";
import type { Meta, StoryObj } from "@storybook/react";

/**
 * SAL brand components, ported from packages/brand/assets/components (Document Cover,
 * Document Footer, Form Header, Section Head): Light headlines,
 * hairlines, square corners and one accent. Screen components are in
 * "Components/Screens", social posts in "Social/Templates".
 */
const meta = {
  title: "Components/Brand",
} satisfies Meta;

export default meta;

type Story = StoryObj<typeof meta>;

export const TypeStyles: Story = {
  render: () => (
    <div className="grid max-w-4xl gap-5">
      <h1 className="type-display-xl">The paper and the pen.</h1>
      <h2 className="type-display">Display: Light, in ink</h2>
      <h3 className="type-title">Title: 44 px Light, standing alone</h3>
      <h4 className="type-heading">Heading</h4>
      <p className="type-lede">
        Lede: a society for literature, theater and the arts.
      </p>
      <p className="type-body">Body text is Regular, 1.6 leading.</p>
      <p className="type-caption text-text-secondary">
        Caption in text-secondary (ash): News · October 14
      </p>
      <p className="type-label">
        Label: names fields and columns, never above a title
      </p>
      <p className="reading max-w-[44ch] text-[1.375rem]">
        Reading: Markazi Text, for the body of the paper's pieces.
      </p>
      <p className="type-code">SAL-GOV-01 · Article 7</p>
    </div>
  ),
};

/** Arabic: Ubuntu Regular, in one color; the reading face is Markazi Text. */
export const TypeStylesArabic: Story = {
  render: () => (
    <div className="grid max-w-4xl gap-5" dir="rtl" lang="ar">
      <h1 className="type-display-xl">والقرطاسُ والقلمُ.</h1>
      <h3 className="type-title">هذا الفصل</h3>
      <p className="type-lede">جمعية للأدب والمسرح والفنون.</p>
      <p className="type-body">النص بخط Ubuntu العادي.</p>
      <p className="reading max-w-[44ch]">
        وللقراءة في «قرطاس» خط Markazi Text.
      </p>
    </div>
  ),
};

export const Section: Story = {
  render: () => (
    <div className="grid max-w-4xl gap-6">
      <SectionHead
        action={
          <a className="link type-caption" href="#events">
            All events
          </a>
        }
        title="This semester"
      />
      <ul className="border-line grid border-b">
        {["Writing workshop", "Readings and conversation"].map((title, i) => (
          <li
            className="border-line py-space-4 grid grid-cols-[6rem_1fr] gap-x-4 border-t"
            key={title}
          >
            <span className="text-[2.75rem] leading-none font-light">
              {String(13 + i * 7)}
            </span>
            <span className="text-xl">{title}</span>
          </li>
        ))}
      </ul>
    </div>
  ),
};

/** The top of a form, on the site and on the printed backup alike. */
export const Form: Story = {
  render: () => (
    <FormHeader code="SAL-EXB-01 · media-release" symbol title="Photo release">
      Labels are nouns, in sentence case; a field that counts says what it
      counts.
    </FormHeader>
  ),
};

const RELEASE_USES = [
  "Qirtas and the Society's website",
  "The Society's Instagram and YouTube",
  "Posters and printed programs",
];

/**
 * The standard form page, auibsal.org/forms/<number> (decided Nov 7):
 * every form people outside the staff fill, signed by typing a name. The
 * site keeps the signed copy; paper is only a backup.
 */
export const FormPageStory: Story = {
  name: "Form page",
  render: () => (
    <FormPage
      code="SAL-EXB-01 · media-release"
      date="Saturday, November 7"
      dateLabel="Date"
      kept="The Director of Media's team reads it. The signed copy is kept in your account, under Forms."
      purpose="Lets the Society use photos and recordings of you from its events. You can withdraw it at any time in your account."
      signature={{
        hint: "Your typed name is your signature on this form.",
        label: "Type your full name to sign",
      }}
      submit="Sign and send"
      title="Photo release"
    >
      <FormField id="release-name" label="Full name">
        <input
          className="border-text text-text focus-visible:border-accent h-11 w-full border-b bg-transparent outline-none"
          defaultValue="Lina Hassan"
          dir="auto"
          id="release-name"
          type="text"
        />
      </FormField>
      <FormField id="release-event" label="Event">
        <input
          className="border-text text-text focus-visible:border-accent h-11 w-full border-b bg-transparent outline-none"
          defaultValue="Writing workshop, Tuesday, November 17"
          dir="auto"
          id="release-event"
          type="text"
        />
      </FormField>
      <fieldset className="grid gap-2">
        <legend className="text-text mb-2 text-sm font-medium">
          Where the photos may appear
        </legend>
        {RELEASE_USES.map((use) => (
          <label
            className="border-line text-text flex items-center gap-3 border-b py-2"
            key={use}
          >
            <input className="size-4 accent-[var(--accent)]" type="checkbox" />
            {use}
          </label>
        ))}
      </fieldset>
    </FormPage>
  ),
};

/** The printed backup: the same form, photographed into the record the same day. */
export const PrintedForm: Story = {
  render: () => (
    <section
      className="text-text grid max-w-2xl gap-6 bg-white p-8"
      data-theme="light"
    >
      <FormHeader
        code="SAL-EXB-01 · media-release"
        symbol
        title="Photo release"
      />
      <div className="grid grid-cols-2 gap-6">
        {["Full name", "Event", "Signature", "Date"].map((field) => (
          <div className="grid gap-2" key={field}>
            <span className="text-text-secondary text-[10.4px] font-medium tracking-[0.1em] uppercase">
              {field}
            </span>
            <span className="border-text block h-7 border-b" />
          </div>
        ))}
      </div>
    </section>
  ),
};

export const Document: Story = {
  render: () => (
    <article className="grid max-w-3xl gap-6">
      <DocumentHeader
        code="SAL-MED-02"
        subtitle="The logo, colors, type and voice of the Society, quiet by default, one loud thing per page"
        title="Brand and Identity"
      />
      <DocumentFooter
        code="SAL-MED-02"
        end="Version 1"
        title="Brand and Identity"
      />
    </article>
  ),
};

export const Card: Story = {
  render: () => (
    <SalCard className="max-w-sm">
      <h2 className="type-heading">Member name</h2>
      <p className="type-caption">Member since Saturday, October 24</p>
      <p className="type-body text-text-secondary">
        No boxes: a hairline above, the title and a line of text.
      </p>
    </SalCard>
  ),
};

export const Logo: Story = {
  render: () => (
    <div className="grid gap-6">
      <BrandLogo height={64} />
      <BrandLogo height={64} locale="ar" />
      <div className="band p-6">
        <BrandLogo ground="dark" height={64} />
      </div>
    </div>
  ),
};

export const Band: Story = {
  render: () => (
    <section className="band p-8" data-theme="light">
      <h2 className="type-title text-on-band">Join the Society</h2>
      <p>At most one crimson band per page; crimson never on ink.</p>
    </section>
  ),
};

const shelfItems = (titles: readonly string[]) =>
  titles.map((title) => ({
    key: title,
    node: (
      <a className="grid gap-2 hover:underline" href="#shelf">
        <span className="border-line grid aspect-[3/4] place-items-center border p-4 text-center">
          <span className="type-heading">{title}</span>
        </span>
        <span className="type-caption text-text-secondary">{title}</span>
      </a>
    ),
  }));

/**
 * The shelf (decisions.md): one row that scrolls sideways and snaps,
 * moved by swiping or the arrow keys; the item at the start carries the ink
 * hairline. The plain list is always one link away.
 */
export const ShelfRow: Story = {
  render: () => (
    <div className="max-w-4xl">
      <Shelf
        items={shelfItems(["One", "Two", "Three", "Four", "Five", "Six"])}
        label="Shelf"
        listLink={
          <a className="link" href="#list">
            See them as a list
          </a>
        }
        nextLabel="Next"
        previousLabel="Previous"
      />
    </div>
  ),
};

/** On Arabic pages the shelf runs right to left, and so do its keys. */
export const ShelfArabic: Story = {
  render: () => (
    <div className="max-w-4xl" dir="rtl" lang="ar">
      <Shelf
        items={shelfItems(["واحد", "اثنان", "ثلاثة", "أربعة", "خمسة"])}
        label="رف"
        listLink={
          <a className="link" href="#list">
            اعرضها قائمةً
          </a>
        }
        nextLabel="التالي"
        previousLabel="السابق"
      />
    </div>
  ),
};

/**
 * The letter: one template for every letter. A service letter (service-letter), a
 * business letter: the greeting takes a colon, the foot its verification
 * code.
 */
export const LetterStory: Story = {
  name: "Letter",
  render: () => (
    <Letter
      code="SAL-EXB-01"
      date="November 7, 2026"
      foot="hello@auibsal.org · auibsal.org"
      greeting="Dear Ms. Hassan:"
      recipient={["Lina Hassan", "American University of Iraq – Baghdad"]}
      reference="LTR-2026-001"
      signer={{
        name: "Yaqoob Ghassan Mahmood Hussein",
        role: "Secretary",
      }}
      subject="Service letter"
      verify={{
        code: "SVC-2027-4K8P",
        qrLabel: "Check this letter",
        url: "https://auibsal.org/verify/SVC-2027-4K8P",
      }}
    >
      <p>
        This letter records that you served the AUIB Society of Arts and Letters
        as a section editor of Qirtas from September 2026 to May 2027.
      </p>
      <p>
        The Society’s record of your service can be checked at the address
        below.
      </p>
    </Letter>
  ),
};

/** The same service letter in Arabic: its own edition, mirrored. */
export const LetterArabic: Story = {
  name: "Letter, Arabic",
  render: () => (
    <div dir="rtl" lang="ar">
      <Letter
        code="SAL-EXB-01"
        date="7 تشرين الثاني 2026"
        foot="hello@auibsal.org · auibsal.org"
        greeting="السيدة لينا حسن المحترمة،"
        locale="ar"
        recipient={["لينا حسن", "الجامعة الأمريكية في بغداد"]}
        reference="LTR-2026-001"
        signer={{ name: "يعقوب غسان العزاوي", role: "أمين السر" }}
        subject="رسالة خدمة"
        verify={{
          code: "SVC-2027-4K8P",
          qrLabel: "تحقّق من هذه الرسالة",
          url: "https://auibsal.org/verify/SVC-2027-4K8P",
        }}
      >
        <p>
          تشهد هذه الرسالة بأنكِ خدمتِ في جمعية الفنون والآداب محررةً لأحد أقسام
          قرطاس من أيلول 2026 إلى أيار 2027.
        </p>
        <p>يمكن التحقق من سجل خدمتكِ في الجمعية على العنوان أدناه.</p>
      </Letter>
    </div>
  ),
};

/**
 * The membership card, as the member's account shows it (the same fields
 * go to Google Wallet). The card is never printed.
 */
export const MembershipCardStory: Story = {
  name: "Membership card",
  render: () => (
    <MembershipCard
      classLabel="Member"
      labels={{ class: "Class", number: "No.", qr: "Check this card" }}
      locale="en"
      name="Lina Hassan"
      number={42}
      office="Editor-in-Chief"
      qr={{
        left: 0.6,
        value: "https://auibsal.org/verify/member/k3m9q2?t=12345678",
      }}
      since="Since 2026"
      term="Member since 2026 · Valid through August 31, 2027"
      title="Membership card"
    />
  ),
};

/** The card in Arabic. */
export const MembershipCardArabic: Story = {
  name: "Membership card, Arabic",
  render: () => (
    <div dir="rtl" lang="ar">
      <MembershipCard
        classLabel="عضو"
        labels={{
          class: "الفئة",
          number: "الرقم",
          qr: "تحقّق من البطاقة",
        }}
        locale="ar"
        name="لينا حسن"
        number={42}
        office="رئيس التحرير"
        qr={{
          left: 0.6,
          value: "https://auibsal.org/ar/verify/member/k3m9q2?t=12345678",
        }}
        since="منذ 2026"
        term="عضوية منذ 2026 · سارية حتى 31 آب 2027"
        title="بطاقة العضوية"
      />
    </div>
  ),
};

/** A Mutanabbi Prize certificate, in English. */
export const CertificateStory: Story = {
  name: "Certificate",
  render: () => (
    <Certificate
      body={inBrand(
        "For “Small Hours,” a short story, in the Qirtas category of the Mutanabbi Prize of the AUIB Society of Arts and Letters."
      )}
      dated="Given on April 27, 2028"
      lead="This certifies that"
      locale="en"
      motto="The paper and the pen."
      name="Lina Hassan"
      seal={{
        code: inBrand("SAL-EDT · Mutanabbi Prize"),
        qrLabel: "Scan to check this certificate",
        serial: "CERT-2028-001",
        verifyUrl: "https://auibsal.org/verify/a1b2c3d4e5f6",
      }}
      // The site places the seal from /api/seal; the kit holds its file.
      sealSrc="brand-kit/logos/isal/ISAL-MED-02-seal-lapis.svg"
      signers={[
        { name: "", role: "Editor-in-Chief" },
        { name: "", role: "President" },
      ]}
      society="SOCIETY OF ARTS AND LETTERS"
      title="The Mutanabbi Prize"
    />
  ),
};

/** A Qalam certificate in Arabic: mirrored, with the Arabic lockup. */
export const CertificateArabic: Story = {
  name: "Certificate, Arabic",
  render: () => (
    <Certificate
      body={inBrand(
        "أتمّ «قلم»، البرنامج الصيفي لقرطاس، صحيفة جمعية الفنون والآداب في الجامعة الأمريكية."
      )}
      dated="مُنحت في 27 نيسان 2028"
      lead="تشهد الجمعية بأن"
      locale="ar"
      motto="والقرطاسُ والقلمُ."
      name="سارة أحمد"
      seal={{
        code: inBrand("SAL-EDT · قلم"),
        qrLabel: "امسح الرمز للتحقق من هذه الشهادة",
        serial: "CERT-2028-002",
        verifyUrl: "https://auibsal.org/ar/verify/b2c3d4e5f6a1",
      }}
      sealSrc="brand-kit/logos/isal/ISAL-MED-02-seal-lapis.svg"
      signers={[
        { name: "", role: "مسؤول «قلم»" },
        { name: "", role: "رئيس التحرير" },
      ]}
      society="جمعية الفنون والآداب"
      title="شهادة إتمام «قلم»"
    />
  ),
};

/**
 * The email signature (decisions §11), in the email's language only: the
 * sender's name and seat, the Society, the motto, the site and handle, and
 * the paperless line. `emailSignatureText` gives the plain-text version.
 */
export const EmailSignatureStory: Story = {
  name: "Email signature",
  render: () => (
    <div className="grid gap-12 sm:grid-cols-2">
      <EmailSignature name="Your name" seat="Director of Media" />
      <EmailSignature lang="ar" name="اسمك" seat="مدير الإعلام" />
      <pre className="type-code whitespace-pre-wrap">
        {emailSignatureText("en", "Your name", "Director of Media")}
      </pre>
    </div>
  ),
};

/**
 * "Campus partners": AUIB's own offices, on the partners page after the
 * partners (decisions.md, Partners).
 */
export const CampusPartnersStory: Story = {
  name: "Campus partners",
  render: () => (
    <div className="grid gap-12">
      <CampusPartners
        items={[
          { name: "The American University of Iraq – Baghdad" },
          { name: "Office of Student Life" },
          { name: "The American Space" },
        ]}
      />
      <CampusPartners
        items={[
          { name: "الجامعة الأمريكية في بغداد" },
          { name: "مكتب شؤون الطلبة" },
        ]}
        lang="ar"
      />
    </div>
  ),
};

/**
 * Who an event is with, at the foot of its page (decisions.md, Events):
 * "Co-sponsored by" its partners and campus partners, "Thanks to" its
 * sponsors in kind; names with logos, no qualitative words, prices or
 * calls to buy.
 */
export const WhoItsWithStory: Story = {
  name: "Co-sponsored by and Thanks to",
  render: () => (
    <div className="grid gap-12">
      <CoSponsoredBy
        items={[
          { name: "Office of Student Life" },
          { name: "The American Space" },
        ]}
      />
      <ThanksTo items={[{ name: "Iraqi Independent Film Center" }]} />
      <CoSponsoredBy
        items={[{ name: "مكتب شؤون الطلبة" }, { name: "المساحة الأمريكية" }]}
        lang="ar"
      />
      <ThanksTo items={[{ name: "المركز العراقي للفيلم المستقل" }]} lang="ar" />
    </div>
  ),
};

/**
 * The signature block's name (decisions.md, Documents and forms): the
 * whole name, as long as the longest on the register and longer, at a
 * phone's width in both languages. It scales down, then wraps; never cut.
 */
export const SignatureLongestName: Story = {
  render: () => (
    <div className="grid w-[360px] max-w-full gap-6 px-4" data-signatures>
      <SignatureScript name="Abdulrahman Mohammedhussein Abdulkareem Al-Saadi" />
      <div dir="rtl" lang="ar">
        <SignatureScript name="عبدالرحمن محمدحسين عبدالكريم الساعدي" />
      </div>
    </div>
  ),
};
