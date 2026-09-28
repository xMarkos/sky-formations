/// <reference types="jasmine" />
import { ApplicationInitStatus } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DomSanitizer } from '@angular/platform-browser';
import { MatIconRegistry } from '@angular/material/icon';
import { provideIcons } from './icon-initializer';

describe('provideIcons', () => {
    let matIconRegistrySpy: jasmine.SpyObj<MatIconRegistry>;
    let sanitizer: DomSanitizer;

    beforeEach(async () => {
        matIconRegistrySpy = jasmine.createSpyObj('MatIconRegistry', ['addSvgIcon', 'addSvgIconLiteral']);

        TestBed.configureTestingModule({
            providers: [
                provideIcons(),
                { provide: MatIconRegistry, useValue: matIconRegistrySpy },
            ],
        });

        sanitizer = TestBed.inject(DomSanitizer);
        // Run APP_INITIALIZER functions by awaiting the initialization promise
        await TestBed.inject(ApplicationInitStatus).donePromise;
    });

    it('should register all SVG icons and the drag-handle literal on initialization', () => {
        // Verify drag-handle literal icon
        expect(matIconRegistrySpy.addSvgIconLiteral).toHaveBeenCalledWith(
            'drag-handle',
            sanitizer.bypassSecurityTrustHtml(<string><unknown>jasmine.any(String))
        );

        // Verify all 11 SVG icons
        const expectedIcons = [
            { name: 'add-new', url: 'icons/add-cloud.svg' },
            { name: 'swap-alt', url: 'icons/alt-swap.svg' },
            { name: 'swap', url: 'icons/swap.svg' },
            { name: 'swap-ab', url: 'icons/swap-ab.svg' },
            { name: 'swap-horizontal', url: 'icons/swap-horizontal.svg' },
            { name: 'delete', url: 'icons/delete-trashcan.svg' },
            { name: 'fullscreen-enter', url: 'icons/fullscreen-enter.svg' },
            { name: 'fullscreen-exit', url: 'icons/fullscreen-exit.svg' },
            { name: 'cog', url: 'icons/cog.svg' },
            { name: 'move-up', url: 'icons/move-up.svg' },
            { name: 'move-down', url: 'icons/move-down.svg' },
        ];

        expectedIcons.forEach((icon) => {
            expect(matIconRegistrySpy.addSvgIcon).toHaveBeenCalledWith(
                icon.name,
                sanitizer.bypassSecurityTrustResourceUrl(icon.url)
            );
        });

        // Verify total call counts
        expect(matIconRegistrySpy.addSvgIcon).toHaveBeenCalledTimes(11);
        expect(matIconRegistrySpy.addSvgIconLiteral).toHaveBeenCalledTimes(1);
    });

    it('should call addSvgIcon with cog specifically', () => {
        expect(matIconRegistrySpy.addSvgIcon).toHaveBeenCalledWith(
            'cog',
            sanitizer.bypassSecurityTrustResourceUrl('icons/cog.svg')
        );
    });

    it('should call addSvgIconLiteral with drag-handle', () => {
        expect(matIconRegistrySpy.addSvgIconLiteral).toHaveBeenCalledWith(
            'drag-handle',
            sanitizer.bypassSecurityTrustHtml(<string><unknown>jasmine.any(String))
        );
    });
});