import type { Receipt } from "../lib/receipt";

/** Papel branco nos dois temas: é assim que o recibo sai. */
export function ReceiptPreview({ receipt }: { receipt: Receipt }) {
  return (
    <section
      aria-label="Prévia do recibo"
      className="rounded-md border border-border bg-white px-5 py-6 font-[Arial,Helvetica,sans-serif] text-[0.8125rem] leading-relaxed text-black sm:px-8"
    >
      {receipt.logo && <img src={receipt.logo} alt="" className="mb-4 max-h-14 max-w-40 object-contain" />}
      <p className="mb-5 text-center">{receipt.title}</p>
      <p className="wrap-anywhere sm:text-justify">
        {receipt.body.map(({ text, bold }, index) => (bold ? <strong key={index}>{text}</strong> : text))}
      </p>
      <p>{receipt.statement}</p>
      <p className="mt-5 text-right">{receipt.placeAndDate}</p>
      <p className="mt-8 flex items-end gap-1">
        <strong>Assinatura:</strong>
        <span aria-hidden className="mb-1 h-px max-w-64 flex-1 bg-black" />
      </p>
      <div className="mt-3 wrap-anywhere">
        {receipt.signature.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>
    </section>
  );
}
