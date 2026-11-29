/** The relay runs only in the dev server's phone mode (`npm run phone`); never in `npm run dev` or a build. */
export const phoneLinkEnabled = import.meta.env.MODE === 'phone'
