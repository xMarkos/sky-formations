import { EnvironmentProviders, inject, makeEnvironmentProviders, provideAppInitializer } from "@angular/core";
import { provideHttpClient } from "@angular/common/http";
import { provideHttpClientTesting } from "@angular/common/http/testing";
import { DomSanitizer } from "@angular/platform-browser";
import { MatIconRegistry } from "@angular/material/icon";

import { APP_SVG_ICON_LITERALS, APP_SVG_ICON_URLS } from "./icon-initializer";

const TEST_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"></svg>`;

/**
 * Test replacement for provideIcons(): registers the REAL application icon
 * set (same names) as inline literals on the REAL MatIconRegistry, so a
 * template referencing an unknown, mistyped or removed icon fails exactly
 * like production instead of resolving against a permissive stub. Artwork
 * is a placeholder; only name availability is under test.
 */
export function provideTestIcons(): EnvironmentProviders {
    return makeEnvironmentProviders([
        provideHttpClient(),
        provideHttpClientTesting(),
        provideAppInitializer(() => {
            const registry = inject(MatIconRegistry);
            const sanitizer = inject(DomSanitizer);

            for (const iconName of Object.keys(APP_SVG_ICON_URLS))
                registry.addSvgIconLiteral(iconName, sanitizer.bypassSecurityTrustHtml(TEST_SVG));

            for (const iconName of Object.keys(APP_SVG_ICON_LITERALS))
                registry.addSvgIconLiteral(iconName, sanitizer.bypassSecurityTrustHtml(TEST_SVG));
        }),
    ]);
}
