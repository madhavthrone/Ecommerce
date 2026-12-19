import { PRODUCT_GST_RATES } from "@/lib/product-tax";

type ProductSpecifications = {
  shortDescription?: string;
  weight?: string;
  dimensions?: string;
  countryOfOrigin?: string;
  hsnCode?: string;
  gstRatePercent?: number;
};

export function ProductSpecificationFields({
  values,
  errors = {},
}: {
  values?: ProductSpecifications;
  errors?: Record<string, string>;
}) {
  return (
    <>
      <label className="account-field">
        <span>Short product description</span>
        <textarea
          aria-invalid={Boolean(errors.shortDescription)}
          className="account-input min-h-20"
          defaultValue={values?.shortDescription ?? ""}
          maxLength={500}
          name="shortDescription"
          rows={3}
        />
        {errors.shortDescription ? <span className="field-error" role="alert">{errors.shortDescription}</span> : null}
      </label>
      <div className="admin-form-pair">
        <label className="account-field">
          <span>Weight (include unit)</span>
          <input
            aria-invalid={Boolean(errors.weight)}
            className="account-input"
            defaultValue={values?.weight ?? ""}
            maxLength={50}
            name="weight"
            placeholder="e.g. 250 g"
          />
          {errors.weight ? <span className="field-error" role="alert">{errors.weight}</span> : null}
        </label>
        <label className="account-field">
          <span>Dimensions (include unit)</span>
          <input
            aria-invalid={Boolean(errors.dimensions)}
            className="account-input"
            defaultValue={values?.dimensions ?? ""}
            maxLength={100}
            name="dimensions"
            placeholder="e.g. 10 × 5 × 5 cm"
          />
          {errors.dimensions ? <span className="field-error" role="alert">{errors.dimensions}</span> : null}
        </label>
      </div>
      <div className="admin-form-pair">
        <label className="account-field">
          <span>Country of origin</span>
          <input
            aria-invalid={Boolean(errors.countryOfOrigin)}
            className="account-input"
            defaultValue={values?.countryOfOrigin ?? ""}
            maxLength={100}
            name="countryOfOrigin"
          />
          {errors.countryOfOrigin ? <span className="field-error" role="alert">{errors.countryOfOrigin}</span> : null}
        </label>
        <label className="account-field">
          <span>HSN code</span>
          <input
            aria-invalid={Boolean(errors.hsnCode)}
            className="account-input"
            defaultValue={values?.hsnCode ?? ""}
            maxLength={20}
            name="hsnCode"
          />
          {errors.hsnCode ? <span className="field-error" role="alert">{errors.hsnCode}</span> : null}
        </label>
      </div>
      <label className="account-field">
        <span>GST rate (admin only)</span>
        <select
          aria-invalid={Boolean(errors.gstRatePercent)}
          className="account-input"
          defaultValue={values?.gstRatePercent ?? 0}
          name="gstRatePercent"
        >
          {PRODUCT_GST_RATES.map((rate) => (
            <option key={rate} value={rate}>{rate}%</option>
          ))}
        </select>
        {errors.gstRatePercent ? <span className="field-error" role="alert">{errors.gstRatePercent}</span> : null}
      </label>
    </>
  );
}
