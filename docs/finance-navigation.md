# Household Finance navigation

Home opens Combined. His and Hers open the existing individual dashboard views. Plans opens Payment Plans. More retains the full drawer and its separate browser tab actions. The website and desktop shells use one row from 780 CSS pixels and two rows below that. Native builds pair five system controls with three secondary web shortcuts.

## Screen review

| Screen | What the no-ai-design-slop review flagged | Change |
| --- | --- | --- |
| Sign-in and recovery | Transparency under form text hurt readability | Kept the form solid and reserved glass for navigation |
| Home | Two Calendar promotions competed with the totals | Consolidated access in the bar and grouped totals |
| His | Repeated panels pushed upcoming payments down | Combined totals into compact rows on phones |
| Hers | The active person depended heavily on color | Added the person to the page heading and exposed the selection to assistive technology |
| Expenses | Duplicate title and glowing selection | Kept one visible title and used a quiet tinted selection |
| Calendar | A second Home link and individually boxed labels crowded the dates | Removed the duplicate link and flattened the legend |
| Payment Plans | Equally prominent amount cards made comparison harder | Paired amounts with labels and aligned digits |
| ESSO | The scan and add actions competed for attention | Made scan secondary and kept Add Payment Slot prominent |
| More | Mixed emoji sizes and excess glow obscured the current page | Used consistent outline icons and a single selected state |
| Money Allocation | Multiple highlights on the selected pay period | Kept the existing personal colors and a simple underline |
| Pay in 4 | An empty list claimed all payments were complete | Showed “No plans yet” until there is a purchase |
| Purchase Plan | Tall summary panels buried the add action | Placed item count and budget in one summary |
| My To-Do List | Shared label contradicted personal scope and helper text repeated the action | Used Personal and removed the redundant instruction |
| What I Owe | Shared heading conflicted with the private ledger | Used Personal and removed the redundant instruction |
| Profiles | Repeated heading and glowing selected card | Kept one visible heading and a tinted active profile |
| Settings | A gear alone hid the appearance controls | Added Edit appearance and Remember Liquid Glass |
| Appearance | Startup behavior was unclear | Made remembering explicit and kept glass off by default |

## Verification and release limits

Run `python tests/finance_navigation.py` from the repository root with Playwright and Chromium installed. The test blocks external requests, uses an empty local UI state and simulates the native message channel. It exercises eight shortcuts, twelve main views at 320, 390, 820 and 1280 pixels, visibility after sign-out and preference restoration. This does not test real authentication, data sharing or bank records.

Frequent tab changes have no custom sliding animation. Native feedback stays with the platform. Check VoiceOver, larger text, reduced transparency, device rotation, system insets, prompts, receipts and switching while editing on hardware before release.

The iOS source uses UIKit and WebKit. Run `sh native/ios/prepare.sh` on macOS with XcodeGen and Xcode 26 or newer, then open the generated project. It reuses the web icon. Test system material on a supported iPhone or iPad. Android uses the existing Gradle app with AndroidX WebKit. Older WebViews without message listener support retain the web bar. Windows and macOS use the existing Electron shell.

The native shells load their existing hosted finance origins. They need the matching web changes on the origin to activate native navigation. No signed releases, installer updates, download hub publication or production deployment are included in this branch.

## All-screen follow-up

| Screen | Review finding and adjustment |
| --- | --- |
| Sign-in and account creation | Older purple tabs and a different icon made these feel disconnected. Use the app icon, shared selection color and appearance control. |
| Username recovery, password recovery and password reset | Different input and action styles obscured the next step. Use the same field, focus and action styles across all three. |
| Home, His and Hers | The top actions floated individually. Group them in a single toolbar and use the shared heading style. |
| Expenses | Small individual totals wrapped on narrow phones. Give each spending selector a row. |
| Calendar | Month controls blended into the page. Group them while retaining due-date colors. |
| Payment Plans | A repeated add heading competed with the button. Label the section Payment schedule. |
| ESSO | The old heading duplicated two entry actions. Use Scheduled payments. |
| Allocation | The profile selector and allocation form used different borders. Match their field and panel styles. |
| Pay in 4 | The form title repeated the action. Shorten it to Installments. |
| Purchase Plan | The heading repeated the purchase action. Use Purchase research. |
| To-Do and What I Owe | Extra frames around add buttons crowded personal entries. Remove redundant frames. |
| Profiles and Settings | Inconsistent panels and icons distracted from account tools. Use shared surfaces and headings. |
| Add, edit and reminder dialogs | Inconsistent sheets and fields. Keep fields opaque and avoid filters on ancestors of fixed dialogs. |
| Welcome | The separate palette and brand mark were inconsistent. Use the finance icon and shared appearance controls throughout the introduction. |
| Downloads | Mock tiles and duplicate dashboard links distracted from platform selection. Prioritize the device options and carry over the appearance preference. |

The web build uses inline styles in all three documents to preserve the existing standalone distribution. Keep the household-design style and data-ajd-appearance-v2 script synchronized. The custom domain also serves Welcome and Downloads through the shared ajd-download-pages Worker.

## December 23 dashboard review

- Home. Equal weight totals made the amount left hard to find. Lead with income less planned outflow, separate purchases by owner and show six selectable months with exact values. Recent expenses and upcoming dues have separate destinations. Purchases do not change the planned surplus.
- Add and edit expense. Long payment controls and automatic keyboard focus shifted the form sideways. Constrain fields, anchor the actions, shorten the payment labels and keep one vertical scrolling area. Home starts with Together and the dashboard month. The Expenses screen keeps its own month and owner selection.

## December 31 update prompt

| Screen | What the no-ai-design-slop review flagged | Change |
| --- | --- | --- |
| Update prompt, all pages | A square pale-blue button and tighter corners did not match the app's other main actions, and the label wrapped at 320 pixels | Used the app's action blue and pill shape, and tightened Later so the label stays on one line |
| Settings, App version | A version code would mean nothing to the household | Show the release date and one button |

The prompt fades in over 200 ms, and does not move when reduced motion is on.
