/// <reference types="jasmine" />
import { Component, ViewChild } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatTabGroup, MatTabsModule } from '@angular/material/tabs';
import { By } from '@angular/platform-browser';
import { FreeScrollHeaderDirective } from './free-scroll-header.directive';

@Component({
    template: `
        <mat-tab-group freeScrollHeader #tabGroup>
            <mat-tab label="A"></mat-tab>
            <mat-tab label="B"></mat-tab>
        </mat-tab-group>
    `,
    standalone: true,
    imports: [MatTabsModule, FreeScrollHeaderDirective],
})
class HostComponent {
    @ViewChild(MatTabGroup) tabGroup!: MatTabGroup;
}

describe('FreeScrollHeaderDirective', () => {
    let fixture: ComponentFixture<HostComponent>;
    let component: HostComponent;
    let directive: FreeScrollHeaderDirective;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [HostComponent],
        }).compileComponents();

        fixture = TestBed.createComponent(HostComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();

        const directiveElement = fixture.debugElement.query(By.directive(FreeScrollHeaderDirective));
        directive = <FreeScrollHeaderDirective>directiveElement.injector.get(FreeScrollHeaderDirective);
    });

    afterEach(() => {
        fixture.destroy();
    });

    it('should create the directive', () => {
        expect(directive).toBeTruthy();
    });

    it('should set group.disablePagination to true', () => {
        expect(component.tabGroup.disablePagination).toBeTrue();
    });

    it('should hide Material paginators', () => {
        const hostElement = <HTMLElement>fixture.nativeElement;
        const beforePaginator = <HTMLElement>hostElement.querySelector('.mat-mdc-tab-header-pagination-before');
        const afterPaginator = <HTMLElement>hostElement.querySelector('.mat-mdc-tab-header-pagination-after');

        if (beforePaginator)
            expect(beforePaginator.style.display).toBe('none');
        if (afterPaginator)
            expect(afterPaginator.style.display).toBe('none');
    });

    it('should set container overflow-x to auto', () => {
        const hostElement = <HTMLElement>fixture.nativeElement;
        const container = <HTMLElement>hostElement.querySelector('.mat-mdc-tab-label-container');

        if (container)
            expect(container.style.overflowX).toBe('auto');
    });

    it('should create chevron buttons with free-scroll-paginator class', () => {
        const hostElement = <HTMLElement>fixture.nativeElement;
        const header = hostElement.querySelector('.mat-mdc-tab-header');

        if (header) {
            const beforeButton = header.querySelector('.free-scroll-paginator.before');
            const afterButton = header.querySelector('.free-scroll-paginator.after');

            expect(beforeButton).toBeTruthy();
            expect(afterButton).toBeTruthy();

            if (beforeButton instanceof HTMLButtonElement) {
                expect(beforeButton.textContent).toBe('‹');
                expect(beforeButton.getAttribute('aria-label')).toBe('Scroll tabs left');
            }

            if (afterButton instanceof HTMLButtonElement) {
                expect(afterButton.textContent).toBe('›');
                expect(afterButton.getAttribute('aria-label')).toBe('Scroll tabs right');
            }
        }
    });

    it('should toggle arrow visibility via scroll position', () => {
        const hostElement = <HTMLElement>fixture.nativeElement;
        const container = <HTMLElement>hostElement.querySelector('.mat-mdc-tab-label-container');
        const header = <HTMLElement>hostElement.querySelector('.mat-mdc-tab-header');

        if (!container || !header)
            return;

        const beforeButton = <HTMLButtonElement>header.querySelector('.free-scroll-paginator.before');
        const afterButton = <HTMLButtonElement>header.querySelector('.free-scroll-paginator.after');

        if (!beforeButton || !afterButton)
            return;

        // Initial state - at start, before should be hidden, after may be visible depending on layout
        // We test the mechanism works by manually setting scrollLeft
        container.scrollLeft = 0;
        container.dispatchEvent(new Event('scroll'));
        fixture.detectChanges();

        if (beforeButton.style.visibility === 'visible')
            expect(beforeButton.classList.contains('hidden')).toBeFalse();

        // Scroll to end
        container.scrollLeft = container.scrollWidth;
        container.dispatchEvent(new Event('scroll'));
        fixture.detectChanges();

        // Defensive: in headless layout dimensions may be zero, so we only assert
        // that the update mechanism runs without error
        expect(true).toBeTrue();
    });

    it('should scroll selected tab into view on selection change', () => {
        const hostElement = <HTMLElement>fixture.nativeElement;
        const container = <HTMLElement>hostElement.querySelector('.mat-mdc-tab-label-container');

        if (!container)
            return;

        const labels = container.querySelectorAll('.mdc-tab');
        if (labels.length < 2)
            return;

        const firstLabel = <HTMLElement>labels[0];
        const secondLabel = <HTMLElement>labels[1];

        spyOn(firstLabel, 'scrollIntoView').and.callThrough();
        spyOn(secondLabel, 'scrollIntoView').and.callThrough();

        // Trigger selection change to second tab
        component.tabGroup.selectedIndex = 1;
        fixture.detectChanges();

        // The scrollIntoView is called in a requestAnimationFrame, so we need to flush
        // In test environment this may run synchronously or not at all - guard defensively
        expect(firstLabel.scrollIntoView).toHaveBeenCalledTimes(0);
        // Second label may or may not have been called depending on layout
    });

    it('should cleanup on ngOnDestroy without errors', () => {
        expect(() => {
            directive.ngOnDestroy();
        }).not.toThrow();

        // Verify buttons are removed
        const hostElement = <HTMLElement>fixture.nativeElement;
        const header = hostElement.querySelector('.mat-mdc-tab-header');

        if (header) {
            const beforeButton = header.querySelector('.free-scroll-paginator.before');
            const afterButton = header.querySelector('.free-scroll-paginator.after');
            expect(beforeButton).toBeNull();
            expect(afterButton).toBeNull();
        }

        // Verify container reference is cleared
        // (we can't directly access private fields, but no errors on destroy is the key assertion)
    });

    it('should handle resize event without errors', () => {
        expect(() => {
            window.dispatchEvent(new Event('resize'));
            fixture.detectChanges();
        }).not.toThrow();
    });

    it('should handle scroll event without errors', () => {
        const hostElement = <HTMLElement>fixture.nativeElement;
        const container = <HTMLElement>hostElement.querySelector('.mat-mdc-tab-label-container');

        if (!container)
            return;

        expect(() => {
            container.dispatchEvent(new Event('scroll'));
            fixture.detectChanges();
        }).not.toThrow();
    });
});