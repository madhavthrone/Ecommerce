# Design and styling guidelines

## Design direction

Create a polished, premium, modern, restrained storefront. The catalogue may include products such as tulsi malas, but the visual identity must not be overtly devotional or bhakti-themed. Use an original brand identity. Use clearly temporary local placeholder illustrations until real, approved product photography is supplied. Do not copy vrajwasi.in or use unlicensed product imagery.

Favor:

- Clear information hierarchy and generous, consistent spacing.
- Warm neutrals with restrained accent colors chosen as a cohesive palette.
- Legible typography and practical line lengths.
- Consistent button, input, card, border, and radius treatments.
- Clear product pricing, availability, and primary purchase actions.
- Product and category imagery always uses a 1:1 square display frame, filled with `object-fit: cover` and no inset padding. Non-square source images may be cropped for display rather than distorted.
- Responsive layouts designed for mobile first, then expanded for larger screens.
- Subtle transitions that respect reduced-motion preferences.
- Honest trust cues; never invent reviews, certifications, stock urgency, or shipping promises.

Avoid:

- Generic gradients as the main design concept.
- Excessive shadows, animations, badges, and competing colors.
- Crowded layouts and oversized typography that displaces product information.
- Dead buttons, misleading links, fake counters, or unsupported marketing claims.

## Styling implementation rules

1. Use the existing Tailwind CSS setup as the primary styling system.
2. Use CSS custom properties for shared colors and other design tokens; keep global CSS focused on base styles and effects Tailwind cannot express cleanly.
3. Keep JSX class lists readable. Extract a reusable component when a visual pattern repeats; do not create abstractions for one-off trivial markup.
4. Use semantic HTML and accessible names. Inputs need associated labels; icon-only controls need accessible labels.
5. Provide visible keyboard focus and test keyboard interaction for navigation, dialogs, forms, and cart controls.
6. Ensure text and controls have sufficient contrast and touch targets are usable on mobile.
7. Write mobile-first: base styles must fit narrow phones, then enhance layouts with `min-width` breakpoints. Do not rely on desktop-first layouts that are merely compressed for phones.
8. Support narrow viewport layouts without horizontal overflow and verify each page at mobile, tablet, and desktop sizes.
9. Use responsive image sizing and appropriate alternative text. Do not hotlink third-party assets without permission.
10. Keep product and category image frames square (1:1) and use `object-fit: cover` without inset image padding. Product creation requires at least one image, enforced in the form and API.
11. Respect `prefers-reduced-motion`; animation must not block or obscure essential interaction.
12. Use Astryx components and neutral theme where appropriate, following the currently installed package API. Customize the storefront with its own tokens and Tailwind classes.
13. Reuse the project's current styling approach. Do not add another UI framework or animation library without a clear need and approval.

## Category name line breaks

Category names may contain the literal `\n` marker or stored line breaks. Use `formatCategoryDisplayName` from `lib/store-data` for normal text, search labels, admin selectors, and accessibility text so markers display as spaces. Use `formatHomepageCategoryName` only for the category cards in the homepage landing hero, where the marker is an intentional visual line break; apply `white-space: pre-line` to that card title. Keep the original stored value available to the hero and do not duplicate the conversion logic in components.

## Component guidance

Build small, task-focused shared components when useful, for example:

- Site header, mobile navigation, and footer.
- Category tile and category navigation.
- Product card, product grid, and price display.
- Search field and filter/sort controls.
- Quantity selector, add-to-cart control, and cart summary.
- Form field, status message, and loading/empty state.

Avoid giant page components that combine layout, data logic, forms, and every interaction. Keep server-rendered and interactive client components separate where that improves clarity.

## Review checklist

- Does the page work at mobile, tablet, and desktop widths?
- Is the primary action obvious without relying on color alone?
- Can all functionality be reached by keyboard?
- Are loading, empty, validation, and error states designed?
- Are all product claims and images verified or clearly sample content?
- Is the page consistent with existing tokens and components?
