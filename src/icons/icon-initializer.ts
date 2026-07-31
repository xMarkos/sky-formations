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

        addIconLiteral('drag-handle', DRAG_HANDLE_ICON);
        addIcon('add-new', 'icons/add-cloud.svg');
        addIcon('swap-alt', 'icons/alt-swap.svg');
        addIcon('swap', 'icons/swap.svg');
        addIcon('swap-ab', 'icons/swap-ab.svg');
        addIcon('swap-horizontal', 'icons/swap-horizontal.svg');
        addIcon('delete', 'icons/delete-trashcan.svg');
        addIcon('fullscreen-enter', 'icons/fullscreen-enter.svg');
        addIcon('fullscreen-exit', 'icons/fullscreen-exit.svg');
        addIcon('download', 'icons/cloud-download.svg');
        addIcon('upload', 'icons/cloud-upload.svg');
        addIcon('upload-locked', 'icons/cloud-lock.svg');
        addIcon('sync-done', 'icons/cloud-done.svg');
        addIcon('sync-error', 'icons/cloud-error.svg');
        addIcon('copy', 'icons/copy-content.svg');
        addIcon('working', 'icons/blocks-shuffle-3-css.svg');

        function addIcon(iconName: string, url: string) {
            registry.addSvgIcon(iconName, sanitizer.bypassSecurityTrustResourceUrl(url));
        }

        function addIconLiteral(iconName: string, markup: string) {
            registry.addSvgIconLiteral(iconName, sanitizer.bypassSecurityTrustHtml(markup));
        }
    })
}
