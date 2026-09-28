import { inject, provideAppInitializer } from "@angular/core";
import { MatIconRegistry } from "@angular/material/icon";
import { DomSanitizer } from "@angular/platform-browser";

const DRAG_HANDLE_ICON = `
<svg width="100%" fill="currentColor" viewBox="0 0 24 24">
    <path
        d="M10 9h4V6h3l-5-5-5 5h3v3zm-1 1H6V7l-5 5 5 5v-3h3v-4zm14 2l-5-5v3h-3v4h3v3l5-5zm-9 3h-4v3H7l5 5 5-5h-3v-3z">
    </path>
    <path d="M0 0h24v24H0z" fill="none"></path>
</svg>
`;

/** SVG icons loaded from files, by icon name. Single source of truth shared with tests. */
export const APP_SVG_ICON_URLS: Record<string, string> = {
    'add-new': 'icons/add-cloud.svg',
    'swap-alt': 'icons/alt-swap.svg',
    'swap': 'icons/swap.svg',
    'swap-ab': 'icons/swap-ab.svg',
    'swap-horizontal': 'icons/swap-horizontal.svg',
    'delete': 'icons/delete-trashcan.svg',
    'fullscreen-enter': 'icons/fullscreen-enter.svg',
    'fullscreen-exit': 'icons/fullscreen-exit.svg',
    'cog': 'icons/cog.svg',
    'move-up': 'icons/move-up.svg',
    'move-down': 'icons/move-down.svg',
};

/** SVG icons registered from inline markup, by icon name. Single source of truth shared with tests. */
export const APP_SVG_ICON_LITERALS: Record<string, string> = {
    'drag-handle': DRAG_HANDLE_ICON,
};

export function provideIcons() {
    return provideAppInitializer(() => {
        const registry = inject(MatIconRegistry);
        const sanitizer = inject(DomSanitizer);

        for (const [iconName, url] of Object.entries(APP_SVG_ICON_URLS))
            registry.addSvgIcon(iconName, sanitizer.bypassSecurityTrustResourceUrl(url));

        for (const [iconName, html] of Object.entries(APP_SVG_ICON_LITERALS))
            registry.addSvgIconLiteral(iconName, sanitizer.bypassSecurityTrustHtml(html));
    })
}
