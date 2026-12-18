# CSS theming

Deployments can supply a CSS stylesheet to customize the supported colors, fonts, surfaces, and other presentation described below without rebuilding Oni. The remaining follow-up work is listed under [TODO](#todo).

The theme applies only to the documented hooks and CSS rules that the stylesheet
itself targets; it does not automatically recolor every component. An in-app
editor, user-selectable themes, and dark mode are outside the current scope.

## How to use

1. Start with [theme.example.css](../public/theme.example.css). Copy it to
   your own stylesheet, for example `public/theme.css`, and edit its variables.
2. Set its app-relative path in your configuration:

   ```json
   {
     "ui": {
       "themeStylesheet": "theme.css"
     }
   }
   ```

   Add this field to your existing `ui` object; the snippet is not a complete
   configuration.
3. In development, run the server with that configuration. For example,
   `pnpm dev:local` reads `configuration.local.json` unless overridden.
   Open the home and search pages to check the result.
4. For production, copy or mount the stylesheet into nginx's web root at the
   configured path; see [deployment.md](./deployment.md).

To try an example without copying it, set `ui.themeStylesheet` to
`theme.example.css`. Remove the field to use
Oni's default styling. Omitted theme variables keep their existing defaults.

To use your own file in development, put it in `public/`, or in the directory
specified by `ONI_ASSETS_PATH`. Files in `public/` take precedence. Set
`themeStylesheet` to its path relative to the app base, without a leading slash,
for example `themes/site.css`. Each path segment must start with an ASCII letter,
number, underscore, or hyphen; the remaining characters may also include dots.
The path must end in `.css` and cannot contain query strings or external URLs.
Relative paths also work when Oni is hosted under a base path.

For production, copy or mount the stylesheet in nginx's web root, preserving the
configured relative path; see [deployment.md](./deployment.md). Do not put an
editable theme under `assets/`, whose responses are cached as immutable. Other
paths are revalidated on reload by the default nginx configuration.

Oni adds the stylesheet after its initial application styles. If the file cannot
be loaded, the default UI remains available and a warning appears in the browser
console. A theme can briefly appear after the page starts rendering. CSS rules
still follow normal cascade and specificity rules. Supply only trusted CSS:
stylesheets can alter the interface and load external resources.

The deployment file must be **regular CSS**. Tailwind directives such as
`@apply` and `@theme` require compilation; Oni does not generate utilities used
only in an uploaded stylesheet or runtime configuration.

### Verify your theme

- Check home, navigation, search (basic and advanced), filters, records, maps,
  and footer at desktop and mobile widths.
- Check text contrast and hover, focus, selected, and disabled states. Test
  long labels and keyboard navigation.
- Check the browser network panel and console if the stylesheet does not appear.
  A successful request does not guarantee every CSS declaration is valid.
- Remove `ui.themeStylesheet` to check the default appearance; use a missing
  CSS path to check the warning and fallback behavior.

## Theme reference

### Fonts

Set `--oni-font-body` for body text and controls, and `--oni-font-heading` for
headings. If omitted, body text keeps its existing font and headings inherit it.
Element Plus's font-family variable also follows the body font. The examples
retain the default font; change either value to use a different font:

```css
:root {
  --oni-font-body: Arial, sans-serif;
  --oni-font-heading: Georgia, serif;
}
```

For individual elements, `--oni-h1-font-family`, `--oni-h1-font-size`, and
`--oni-h1-font-weight` control all `h1` elements. The same three variables
are available for `h2` through `h6` and `p` (for example,
`--oni-p-font-size`). When unset, headings use the heading font, paragraphs
inherit their font, and each element keeps its existing size and weight.
Setting a size or weight overrides existing utility-based styling for that
element, including responsive sizes. Both example stylesheets include optional,
commented-out values.

For custom fonts, define `@font-face` in the theme stylesheet and provide the
font files, for example in `public/` during development and in nginx's web root
in production. Font URLs are relative to the stylesheet. The development
`ONI_ASSETS_PATH` proxy does not currently serve font files. Include fallback
fonts for characters the custom font does not cover. The ELAN timeline retains
its monospace font.

### Navigation menu

Element Plus menu variables can be set on `#top_menu` to style the navigation.
For example, `--el-menu-active-color` controls the active item and underline,
while `--el-menu-hover-bg-color` controls the item hover background.
`--el-menu-hover-text-color` controls the submenu title and login/user hover text.
Element Plus uses the active color for top-level menu-item hover text too.

The [example stylesheet](../public/theme.example.css) also sets the global
`--el-color-primary` and derives commonly used light and dark shades with
`color-mix()`. These global colors affect other Element Plus controls, not just
navigation. Element Plus does not automatically regenerate its shades when the
primary color changes.

Both example stylesheets define `--oni-color-text-on-primary` and
`--oni-color-text-on-tertiary` as palette values for their respective
backgrounds. In the main example, primary-background text is white and
tertiary-background text uses the highlight color. These are example stylesheet
variables, referenced by the component-specific variables below.

Additional navigation variables:

| Variable                    | Purpose                         | Default             |
| --------------------------- | ------------------------------- | ------------------- |
| `--oni-nav-logo-background` | Background behind the logo      | White               |
| `--oni-nav-language-hover`  | Language switcher text on hover | Tailwind `blue-500` |
| `--oni-nav-user-email`      | User dropdown email text        | Tailwind `gray-600` |

Set `--oni-nav-user-email` on `:root` so it reaches the dropdown, which Element
Plus renders outside the navigation menu. The example themes set
`--oni-nav-language-hover` on `#top_menu` to match its menu hover color.

The compact `.oni-shell-spacer` below navigation uses `--oni-color-highlight`,
or Tailwind `gray-100` when unset. It appears on shell pages except home and the
list and map search views.

### Search area

Set `--oni-search-area-background` to change the background surrounding the search
bar and the matching wavy edge. It defaults to Tailwind's `gray-100`. This affects
basic and advanced search in both List and Map views. Set `--oni-search-area-text`
to change the surrounding labels, messages, and link buttons. Without it, their
existing colors are retained. The input and other buttons keep their own colors.
Choose background and text colors that keep all controls readable.

The `.oni-search-area` and `.oni-search-area-wave` classes identify the area and
its wavy edge.

### Type-filter checkboxes

The checkboxes in both basic and advanced search use:

| Variable                            | Purpose                   | Default                                     |
| ----------------------------------- | ------------------------- | ------------------------------------------- |
| `--oni-type-filter-text`            | Checkbox label text       | Search-area text color                      |
| `--oni-type-filter-checkbox-size`   | Checkbox width and height | `1rem` (16px at the default root font size) |
| `--oni-type-filter-checkbox-accent` | Checked checkbox color    | Browser default                             |

The `.oni-type-filters` class identifies the group, and
`.oni-type-filter-checkbox` identifies its inputs. Normally checkboxes use native
browser styling, which does not provide a separate checkmark color.

The [example stylesheet](../public/theme.example.css) opts into custom checkbox
styling and uses `--oni-type-filter-checkbox-checkmark` for the checkmark and
indeterminate mark. Copy its checkbox rules as well as the variables into your own
theme if you want to configure that color. Without those rules the browser chooses
the mark color. Checkboxes revert to native styling in forced-colors mode. Choose
colors that remain visible against the search-area background and each other.

### Basic search input

The home and basic search inputs share [SearchBar.vue](../src/components/SearchBar.vue)
and support:

| Variable                       | Purpose                               | Default                                                                     |
| ------------------------------ | ------------------------------------- | --------------------------------------------------------------------------- |
| `--oni-search-background`      | Input background                      | Element Plus input color                                                    |
| `--oni-search-text`            | Input text                            | Element Plus regular text color                                             |
| `--oni-search-placeholder`     | Placeholder text                      | Theme text color, or Element Plus placeholder color if no theme text is set |
| `--oni-search-icon`            | Search and clear icon colors          | Element Plus regular and info colors                                        |
| `--oni-search-icon-hover`      | Search and clear icons on hover       | `#dc2626`                                                                   |
| `--oni-search-icon-background` | Search and clear icon area background | Theme input background, or Element Plus light-fill color                    |
| `--oni-search-divider`         | Divider beside the clear button       | Tailwind `gray-300`                                                         |

`.oni-search-input` and `.oni-search-submit` are the corresponding styling hooks.
The home page does not display type filters or the advanced-search link.
For example, a deployment theme can set:

```css
:root {
  --oni-search-area-background: #dbeafe;
  --oni-search-area-text: #1f2937;
  --oni-search-background: #242424;
  --oni-search-text: #ffffff;
  --oni-search-icon: #d1d5db;
  --oni-search-icon-hover: #ffffff;
  --oni-search-icon-background: #374151;
}
```

Text and icon colors are configured independently; they are not automatically
calculated from the background. Choose colors with sufficient contrast, including
placeholder and hover states.

The advanced Search button also uses `--oni-search-icon`,
`--oni-search-icon-hover`, and `--oni-search-icon-background` for its text, icon,
and background. When those variables are not set, it retains the default primary
button colors.

Advanced search help supports `--oni-search-help-highlight-background` and
`--oni-search-help-highlight-text` for the table header and highlighted row,
defaulting to Tailwind `gray-50` and `gray-700`. The help link uses
`--oni-search-help-link`, or inherits its text color when unset. Choose
highlight and link colors that remain readable against their backgrounds.

The home page's Browse all button has separate variables:
`--oni-home-browse-background`, `--oni-home-browse-text`,
`--oni-home-browse-hover-background`, and `--oni-home-browse-hover-text`.
Without them it retains the Element Plus button colors. Its styling hook is
`.oni-home-browse`. The example themes match it to the search icon area.

### Home hero

The example stylesheets set `--oni-home-hero-background` and apply it through
the `.oni-home-hero` class. Copy both the variable and its class rule into a
custom theme. Without the rule, the configured `ui.home.hero.backgroundClass`
is retained. A configured background image remains visible over the color.
Choose a background that keeps the hero text readable.

### Facets and selected filters

The following variables apply to the refinement panel and selected filter buttons:

| Variable                                                          | Purpose                                   | Default                          |
| ----------------------------------------------------------------- | ----------------------------------------- | -------------------------------- |
| `--oni-facet-background`                                          | Facet cards, sorting and filter controls  | White                            |
| `--oni-facet-border`                                              | Facet card and floating-controls borders  | Tailwind `gray-200`              |
| `--oni-facet-heading`                                             | Refinement and facet headings             | Tailwind `gray-600`              |
| `--oni-facet-text`                                                | Facet labels and date headings            | Tailwind `gray-800` / `gray-700` |
| `--oni-facet-muted`                                               | Date counts, icons, and facet status text | Tailwind `gray-500`              |
| `--oni-facet-count-background` / `--oni-facet-count-text`         | Count badges                              | Tailwind `purple-500` / white    |
| `--oni-facet-checkbox-background` / `--oni-facet-checkbox-border` | Regular facet checkboxes                  | White / Tailwind `gray-300`      |
| `--oni-facet-checkbox-accent`                                     | Checked regular facet checkboxes          | Browser default accent           |
| `--oni-facet-row-hover`                                           | Date facet row hover                      | Tailwind `gray-50`               |
| `--oni-filter-chip-color`                                         | Selected filter text and hover background | `#626aef`                        |
| `--oni-filter-chip-background` / `--oni-filter-chip-border`       | Selected filter background and border     | Tints of the chip color          |
| `--oni-filter-chip-hover-text`                                    | Selected filter text on hover and press   | White                            |
| `--oni-results-divider`                                           | Divider above search results              | Tailwind `red-700`               |
| `--oni-results-background`                                        | Results heading background                | White                            |

Date facet checkboxes use Element Plus colors, including `--el-color-primary`.
The Apply Filters button uses Element Plus warning colors. Check contrast for
normal, hover and selected states when changing these values.

Facet panels, sorting/filter surfaces and record sidebar cards use
`--oni-sidebar-card-radius`, defaulting to `0.75rem` (Tailwind `rounded-xl`).
The Access card uses the same radius wherever it appears. For example, set it
to `0` for square corners or `1rem` for rounder corners. Buttons, checkboxes,
date rows and the floating filter controls keep their own shapes.

### Records and lists

These variables style record headings, links, photo placeholders, search-result
metadata and linked-media panels. List headers and record section dividers also
use `--oni-results-background` and `--oni-results-divider` above.

| Variable                                                                                            | Purpose                                              | Default                                                     |
| --------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | ----------------------------------------------------------- |
| `--oni-record-surface`                                                                              | Record heading and photo button background           | White                                                       |
| `--oni-record-link` / `--oni-record-link-hover` / `--oni-record-link-visited`                       | Record links and their existing hover/visited states | Tailwind `blue-600` / `blue-800` / `purple-600`             |
| `--oni-record-secondary-text` / `--oni-record-subtle-text`                                          | Result metadata and subdued identifiers/icons        | Tailwind `gray-700` / `gray-500`                            |
| `--oni-record-info-icon`                                                                            | Record information icons                             | Gray                                                        |
| `--oni-record-photo-border` / `--oni-record-photo-background` / `--oni-record-photo-text`           | Person photo placeholder and thumbnail border        | Tailwind `gray-300` / `gray-100` / `gray-600` or `gray-500` |
| `--oni-record-thumbnail-background`                                                                 | Person photo thumbnail background                    | Tailwind `gray-50`                                          |
| `--oni-record-badge-background` / `--oni-record-badge-text` / `--oni-record-badge-hover-background` | Search-result segment badges                         | Tailwind `gray-100` / `gray-700` / `gray-200`               |
| `--oni-record-media-background` / `--oni-record-media-border`                                       | Linked-media panel                                   | Tailwind `gray-50` / `gray-200`                             |

Only links that previously had hover or visited colors use those respective
variables. Choose colors that remain readable against the associated surfaces.

### Access and startup errors

Access status text and icons use `--oni-access-open-text` and
`--oni-access-restricted-text`; their defaults are Tailwind `emerald-700` and
`amber-700`. The corresponding search-result borders use
`--oni-access-open-border` and `--oni-access-restricted-border`, defaulting to
`emerald-600` and `amber-500`. The example themes retain these status colors.

The startup error page supports `--oni-error-text`, `--oni-error-background`,
and `--oni-error-border`, defaulting to Tailwind `gray-800`, `red-50`, and
`red-300`. If configuration fails before the deployment stylesheet can load,
the startup error uses its defaults instead. Element Plus alerts use its own
color variables and are not affected by these startup-error variables.

### Maps

The home and search maps use `--oni-map-cell-single`, `--oni-map-cell-small`,
`--oni-map-cell-medium`, and `--oni-map-cell-large` for geohash counts of 1,
2–10, 11–30, and over 30 respectively. Their defaults are `#ffea1f`,
`#4470a2`, `#14a848`, and `#ff0000`. Both the cell outline and fill use the
same color. These variables apply to Leaflet's SVG renderer; its canvas fallback
retains the default colors.

`--oni-map-marker-count` controls marker text (default `brown`).
`--oni-map-control-icon` controls the search-map reset icon (default black);
`--oni-map-loading-background` and `--oni-map-loading-text` control the loading
indicator (default white and inherited text). `--oni-map-attribution` controls
home-map attribution text (default Tailwind `gray-500`). Search-map popup
metadata uses the record text variables above. Popup title, collection and
“See more” links use `--oni-map-popup-link` and `--oni-map-popup-link-hover`,
falling back to the corresponding record-link colors, or Leaflet's `#0078a8`
when unset. `--oni-map-marker-filter` applies
a CSS filter to marker images, without changing count text, and defaults to
`none`. It affects the whole image rather than individual pixels. Base-map tiles
are not recolored by these variables.

### Media

| Variable                                                 | Purpose                          | Default                                           |
| -------------------------------------------------------- | -------------------------------- | ------------------------------------------------- |
| `--oni-media-icon`                                       | Media and communication icons    | Semi-transparent black; Manku icons use `#737373` |
| `--oni-media-text-background` / `--oni-media-text-color` | Plain-text preview               | Tailwind `slate-50` / inherited text              |
| `--oni-media-status-text`                                | PDF preview error text           | Tailwind `gray-500`                               |
| `--oni-tooltip-background` / `--oni-tooltip-text`        | Truncated-text tooltip and arrow | Tailwind `gray-900` / white                       |

Choose distinct map-cell and status colors with sufficient contrast.

### Images

`--oni-logo-filter` and `--oni-error-illustration-filter` accept CSS `filter`
values and default to `none`. They affect the whole image, not individual SVG
colors. To replace the logo or 404 illustration instead, configure
`ui.logoFilename` or `ui.presentation.errorPageImage` as described in
[configuration.md](./configuration.md).

### Footer

The footer supports these variables and the `.oni-footer` and `.oni-footer-link`
styling hooks:

| Variable                  | Purpose                   | Default                                       |
| ------------------------- | ------------------------- | --------------------------------------------- |
| `--oni-footer-background` | Footer background         | Tailwind's `gray-50`                          |
| `--oni-footer-text`       | Copyright text            | Inherited text color                          |
| `--oni-footer-link`       | Footer links              | Footer text, or existing link colors          |
| `--oni-footer-link-hover` | Footer links when hovered | Footer link or text, or existing hover colors |

Set text and link colors with sufficient contrast against the footer background,
including on hover. The [example stylesheet](../public/theme.example.css) shows
the variables in use.

## Loading and security considerations

- The configured path is relative to the application base and only accepts CSS files.
- The development proxy serves CSS from `ONI_ASSETS_PATH`; nginx serves production CSS.
  CSS cascade layers and selector specificity affect which rules win.
- Load only stylesheets from trusted administrators. CSS can obscure the interface
  and load external resources; restricting stylesheet sources with a content security
  policy can reduce exposure.
- Test missing files and load errors as well as successful loading. Do not treat
  ignored invalid declarations as detectable load errors.

## TODO

The following configuration-to-CSS migration is deferred. These fields still
work as documented in [configuration.md](./configuration.md); do not remove
them until a compatibility and migration approach is agreed.

- [ ] Move `ui.logoTitleClass` and `ui.logoTitleSize` styling to theme CSS.
- [ ] Move the `ui.navHeight` logo-row height to theme CSS.
- [ ] Move `ui.splash.textClass` typography, color, and spacing to theme CSS.
  It is currently required when `ui.splash` is configured.
- [ ] Replace `ui.home.hero.backgroundClass` with theme styling where appropriate.
  The existing `.oni-home-hero` theme rule already supports background colors.
- [ ] Move presentation classes in `ui.home.content` and inline styles/classes
  in `ui.citeData.help.text` to CSS, while retaining the configured content and
  links.

Account for existing inline styles and configured classes, preserve current
deployments, and update the schema, examples, and documentation when migrating.
