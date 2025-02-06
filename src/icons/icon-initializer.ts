import { APP_INITIALIZER } from "@angular/core";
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
    return {
        provide: APP_INITIALIZER,
        useFactory(registry: MatIconRegistry, sanitizer: DomSanitizer) {
            return () => {
                registry.addSvgIconLiteral('drag-handle', sanitizer.bypassSecurityTrustHtml(DRAG_HANDLE_ICON));
                registry.addSvgIcon('add-new', sanitizer.bypassSecurityTrustResourceUrl('icons/add-cloud.svg'));
                registry.addSvgIcon('swap-alt', sanitizer.bypassSecurityTrustResourceUrl('icons/alt-swap.svg'));
                registry.addSvgIcon('swap', sanitizer.bypassSecurityTrustResourceUrl('icons/swap.svg'));
                registry.addSvgIcon('swap-ab', sanitizer.bypassSecurityTrustResourceUrl('icons/swap-ab.svg'));
                registry.addSvgIcon('swap-horizontal', sanitizer.bypassSecurityTrustResourceUrl('icons/swap-horizontal.svg'));
                registry.addSvgIcon('delete', sanitizer.bypassSecurityTrustResourceUrl('icons/delete-trashcan.svg'));
                registry.addSvgIcon('fullscreen-enter', sanitizer.bypassSecurityTrustResourceUrl('icons/fullscreen-enter.svg'));
                registry.addSvgIcon('fullscreen-exit', sanitizer.bypassSecurityTrustResourceUrl('icons/fullscreen-exit.svg'));
            };
        },
        multi: true,
        deps: [MatIconRegistry, DomSanitizer],
    }
}
