import { Route, Routes, UrlMatchResult, UrlSegment, UrlSegmentGroup } from '@angular/router';
import { AppComponent } from './app.component';

export const routes: Routes = [
    {
        path: 'plans/:id',
        component: AppComponent,
    },
    {
        path: '',
        pathMatch: 'full',
        component: AppComponent,
    },
];
