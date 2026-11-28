import { brand } from "@repo/config";
import QRCode from "react-qr-code";
import { cn, dirOf } from "../../lib/utils";
import { BrandLogo } from "../brand-logo";
import { Guilloche, seedFromText } from "./guilloche";
import { CertificateBorder } from "./pattern";
import { SignatureScript } from "./signature-script";

interface Signer {
  /** The signer's name on the platform; empty until they sign. */
  readonly name: string;
  /** Their seat: "Editor-in-Chief", "Qalam lead", "President". */
  readonly role: string;
}

export interface CertificateProps {
  /** What it is for (the Prize's citation, or finishing Qalam). */
  readonly body: string;
  readonly className?: string;
  /** "Given on April 27, 2028" / «مُنحت في 27 نيسان 2028». */
  readonly dated: string;
  /** "This certifies that" / «تشهد الجمعية بأن». */
  readonly lead: string;
  /**
   * The one language of this certificate, the one its recipient chose; the
   * Arabic one is mirrored and carries the Arabic lockup.
   */
  readonly locale: "en" | "ar";
  /** The motto, at the foot. */
  readonly motto: string;
  /** The recipient's full name (a Qalam student's appears only here). */
  readonly name: string;
  /** A line in place of the date when the certificate was revoked. */
  readonly notice?: string;
  /** The foot: the rosette from the serial, the codes and the QR. */
  readonly seal: {
    /** The kind's code: "SAL-EDT · Qalam". */
    readonly code: string;
    readonly qrLabel: string;
    readonly serial: string | null;
    /** auibsal.org/verify/<code>, once issued. */
    readonly verifyUrl: string | null;
  };
  /** Where the seal's image comes from: the site's /api/seal. */
  readonly sealSrc?: string;
  /** Who signs, in order: two each. */
  readonly signers: readonly [Signer, Signer];
  /** "AUIB Society of Arts and Letters", under the lockup. */
  readonly society: string;
  /** "Certificate of completion, Qalam" or "The Mutanabbi Prize". */
  readonly title: string;
}

/**
 * The certificate (SAL-MED-02; decided Nov 7): one component for the two
 * the Society gives, finishing Qalam and the Mutanabbi Prize (each
 * category). A4 landscape: the lockup, the title in Light, "This certifies
 * that", the name over a hairline, what it is for, the date it was given,
 * the two signers, the motto, and at the foot a rosette drawn from the
 * serial (its check page draws the same one), the serial and address, and
 * a QR to auibsal.org/verify/<code>. "Download PDF" is the browser's own
 * print-to-PDF, so Arabic is shaped correctly. A certificate is paper:
 * always the light ground.
 */
export const Certificate = (props: CertificateProps) =>
  brand === "isal" ? (
    <IsalCertificate {...props} />
  ) : (
    <FirstCertificate {...props} />
  );

/**
 * The certificate under ISAL-MED-02 (the guide, Certificates and the card):
 * landscape A4, white even in dark mode, inside the rosette border with its
 * hairline frame. The lockup at the top start, the record number at the top
 * end, the title in Kufam, the name, what it is for and the date; the two
 * signatures (the name in the script hand above the line, the printed name
 * and seat below) with the seal's image between them, and the verification
 * line at the foot, all inside the frame.
 */
const IsalCertificate = ({
  body,
  className,
  dated,
  lead,
  locale,
  name,
  notice,
  seal,
  sealSrc = "/api/seal",
  signers,
  title,
}: CertificateProps) => (
  <article
    className={cn(
      "relative aspect-[297/210] w-full bg-white text-[#273236] print:break-inside-avoid",
      className
    )}
    data-theme="light"
    dir={dirOf(locale)}
    lang={locale}
  >
    <CertificateBorder />
    <div className="absolute inset-x-[11%] inset-y-[15%] grid content-between gap-3 text-center">
      <header className="flex items-start justify-between gap-4">
        <BrandLogo ground="light" height={52} locale={locale} />
        {seal.serial ? (
          <p className="type-code pt-1 text-sm" dir="ltr">
            {seal.serial}
          </p>
        ) : null}
      </header>
      <div className="grid justify-items-center gap-3">
        <h1 className="text-[2.25rem] leading-tight">{title}</h1>
        <p>{lead}</p>
        <p className="border-line border-b px-8 pb-1 text-[1.75rem]">{name}</p>
        <p className="max-w-2xl">{body}</p>
        <p className={notice ? "font-medium" : "text-sm text-[#5C6568]"}>
          {notice ?? dated}
        </p>
      </div>
      <footer className="grid gap-3">
        <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-6 text-sm">
          {[signers[0], null, signers[1]].map((signer, index) =>
            signer ? (
              <div className="grid gap-1" key={signer.role}>
                {signer.name ? <SignatureScript name={signer.name} /> : null}
                <span className="border-line border-t pt-1 font-medium">
                  {signer.name}
                </span>
                <span className="text-[#5C6568]">{signer.role}</span>
              </div>
            ) : (
              // biome-ignore lint/performance/noImgElement: the seal, as supplied, placed by the site
              <img
                alt=""
                className="size-24"
                height={96}
                key={`seal-${String(index)}`}
                src={sealSrc}
                width={96}
              />
            )
          )}
        </div>
        <div className="flex items-center justify-center gap-4">
          <p className="text-xs text-[#5C6568]" dir="ltr">
            {[seal.code, seal.verifyUrl].filter(Boolean).join(" · ")}
          </p>
          {seal.verifyUrl ? (
            <QRCode
              aria-label={seal.qrLabel}
              className="size-14 shrink-0"
              size={56}
              value={seal.verifyUrl}
            />
          ) : null}
        </div>
      </footer>
    </div>
  </article>
);

const FirstCertificate = ({
  body,
  className,
  dated,
  lead,
  locale,
  motto,
  name,
  notice,
  seal,
  signers,
  society,
  title,
}: CertificateProps) => (
  <article
    className={cn(
      "border-line bg-surface text-text grid aspect-[297/210] w-full content-between gap-6 border-2 p-10 text-center print:rounded-none print:border-0",
      className
    )}
    data-theme="light"
    dir={dirOf(locale)}
    lang={locale}
  >
    <header className="grid justify-items-center gap-2">
      <BrandLogo ground="light" height={56} locale={locale} />
      <p className="type-label tracking-widest">{society}</p>
    </header>

    <div className="grid justify-items-center gap-4">
      <h1 className="text-text text-4xl font-light">{title}</h1>
      <p className="type-body">{lead}</p>
      <p className="border-line border-b px-8 pb-1 text-3xl font-light">
        {name}
      </p>
      <p className="type-body max-w-2xl text-lg">{body}</p>
      <p className={notice ? "text-text font-medium" : "type-caption"}>
        {notice ?? dated}
      </p>
    </div>

    <footer className="grid gap-6">
      <p className="type-caption">{motto}</p>
      <div className="grid grid-cols-2 items-end gap-6 text-sm">
        {signers.map((signer) => (
          <div
            className="border-line grid gap-1 border-t pt-2"
            key={signer.role}
          >
            <span className="font-medium">{signer.name}</span>
            <span className="type-caption">{signer.role}</span>
          </div>
        ))}
      </div>
      <div className="flex items-end justify-between gap-6">
        {seal.serial ? (
          <Guilloche
            className="size-20 shrink-0"
            number={seedFromText(seal.serial)}
            stroke="stroke-text"
          />
        ) : (
          <span />
        )}
        <p className="type-caption self-center" dir="ltr">
          {[seal.serial, seal.code, seal.verifyUrl].filter(Boolean).join(" · ")}
        </p>
        {seal.verifyUrl ? (
          <QRCode
            aria-label={seal.qrLabel}
            className="size-20 shrink-0"
            size={80}
            value={seal.verifyUrl}
          />
        ) : (
          <span />
        )}
      </div>
    </footer>
  </article>
);
