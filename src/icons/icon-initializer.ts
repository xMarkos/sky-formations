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

export function provideIcons() {
    return provideAppInitializer(() => {
        const registry = inject(MatIconRegistry);
        const sanitizer = inject(DomSanitizer);

        addSvgIconLiteral('drag-handle', DRAG_HANDLE_ICON);
        addSvgIcon('add-new', 'icons/add-cloud.svg');
        addSvgIcon('swap-alt', 'icons/alt-swap.svg');
        addSvgIcon('swap', 'icons/swap.svg');
        addSvgIcon('swap-ab', 'icons/swap-ab.svg');
        addSvgIcon('swap-horizontal', 'icons/swap-horizontal.svg');
        addSvgIcon('delete', 'icons/delete-trashcan.svg');
        addSvgIcon('fullscreen-enter', 'icons/fullscreen-enter.svg');
        addSvgIcon('fullscreen-exit', 'icons/fullscreen-exit.svg');
        addSvgIcon('cog', 'icons/cog.svg');
        addSvgIcon('move-up', 'icons/move-up.svg');
        addSvgIcon('move-down', 'icons/move-down.svg');

        function addSvgIcon(iconName: string, url: string) {
            registry.addSvgIcon(iconName, sanitizer.bypassSecurityTrustResourceUrl(url))
        }

        function addSvgIconLiteral(iconName: string, html: string) {
            registry.addSvgIconLiteral(iconName, sanitizer.bypassSecurityTrustHtml(html))
        }
    })
}
