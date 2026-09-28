/// <reference types="jasmine" />
import { of } from 'rxjs';
import { HttpRequest, HttpResponse, HttpEventType, HttpHeaders } from '@angular/common/http';
import { yamlInterceptor } from './yaml-interceptor';

describe('yamlInterceptor', () => {
  function createMockRequest(overrides: Partial<{ responseType: string; url: string }> = {}): HttpRequest<unknown> {
    return new HttpRequest('GET', overrides.url ?? '/test', undefined, {
      responseType: <'json'>(overrides.responseType ?? 'json'),
    });
  }

  function createResponseEvent<T>(body: T, headers: Record<string, string> = {}): HttpResponse<T> {
    const httpHeaders = new HttpHeaders(headers);
    return new HttpResponse({ body, headers: httpHeaders });
  }

  it('non-json responseType passes request through untouched', (done) => {
    const req = createMockRequest({ responseType: 'text' });
    let capturedReq: HttpRequest<unknown> | null = null;

    const handler = (_r: HttpRequest<unknown>) => {
      capturedReq = _r;
      return of(createResponseEvent('ok'));
    };

    yamlInterceptor(req, handler).subscribe({
      next: () => {
        expect(capturedReq).toBe(req);
        done();
      },
      error: done.fail,
    });
  });

  it('json request is cloned to responseType blob', (done) => {
    const req = createMockRequest({ responseType: 'json' });
    let capturedReq: HttpRequest<unknown> | null = null;

    const handler = (_r: HttpRequest<unknown>) => {
      capturedReq = _r;
      const blob = new Blob(['{"key":"value"}'], { type: 'application/json' });
      return of(createResponseEvent(blob, { 'content-type': 'application/json' }));
    };

    yamlInterceptor(req, handler).subscribe({
      next: () => {
        expect(capturedReq).not.toBe(req);
        expect(capturedReq!.responseType).toBe('blob');
        expect(capturedReq!.url).toBe(req.url);
        expect(capturedReq!.method).toBe(req.method);
        done();
      },
      error: done.fail,
    });
  });

  it('JSON content-type body parsed to object', (done) => {
    const req = createMockRequest({ responseType: 'json' });
    const jsonBody = { foo: 'bar', num: 42 };

    const handler = (_r: HttpRequest<unknown>) => {
      const blob = new Blob([JSON.stringify(jsonBody)], { type: 'application/json' });
      return of(createResponseEvent(blob, { 'content-type': 'application/json' }));
    };

    yamlInterceptor(req, handler).subscribe({
      next: (event) => {
        if (event.type === HttpEventType.Response) {
          expect(event.body).toEqual(jsonBody);
          done();
        }
      },
      error: done.fail,
    });
  });

  it('YAML content-type body parsed via yaml lib', (done) => {
    const req = createMockRequest({ responseType: 'json' });
    const yamlContent = 'key: value\nnumber: 123';

    const handler = (_r: HttpRequest<unknown>) => {
      const blob = new Blob([yamlContent], { type: 'application/yaml' });
      return of(createResponseEvent(blob, { 'content-type': 'application/yaml' }));
    };

    yamlInterceptor(req, handler).subscribe({
      next: (event) => {
        if (event.type === HttpEventType.Response) {
          expect(event.body).toEqual({ key: 'value', number: 123 });
          done();
        }
      },
      error: done.fail,
    });
  });

  it('YAML with .yml extension content-type parsed via yaml lib', (done) => {
    const req = createMockRequest({ responseType: 'json' });
    const yamlContent = 'items:\n  - a\n  - b';

    const handler = (_r: HttpRequest<unknown>) => {
      const blob = new Blob([yamlContent], { type: 'application/yml' });
      return of(createResponseEvent(blob, { 'content-type': 'application/yml' }));
    };

    yamlInterceptor(req, handler).subscribe({
      next: (event) => {
        if (event.type === HttpEventType.Response) {
          expect(event.body).toEqual({ items: ['a', 'b'] });
          done();
        }
      },
      error: done.fail,
    });
  });

  it('unsupported content-type yields null body and warns', (done) => {
    const req = createMockRequest({ responseType: 'json' });
    const warnSpy = spyOn(console, 'warn');

    const handler = (_r: HttpRequest<unknown>) => {
      const blob = new Blob(['<?xml version="1.0"?><root/>'], { type: 'application/xml' });
      return of(createResponseEvent(blob, { 'content-type': 'application/xml' }));
    };

    yamlInterceptor(req, handler).subscribe({
      next: (event) => {
        if (event.type === HttpEventType.Response) {
          expect(event.body).toBeNull();
          expect(warnSpy).toHaveBeenCalledWith(
            'Could not parse response: content-type not supported: %s',
            'application/xml',
          );
          done();
        }
      },
      error: done.fail,
    });
  });

  it('non-Response events pass through', (done) => {
    const req = createMockRequest({ responseType: 'json' });

    const handler = (_r: HttpRequest<unknown>) => {
      return of(<any>{ type: HttpEventType.Sent });
    };

    yamlInterceptor(req, handler).subscribe({
      next: (event) => {
        expect(event.type).toBe(HttpEventType.Sent);
        done();
      },
      error: done.fail,
    });
  });

  it('response without content-type header yields null body', (done) => {
    const req = createMockRequest({ responseType: 'json' });
    const warnSpy = spyOn(console, 'warn');

    const handler = (_r: HttpRequest<unknown>) => {
      const blob = new Blob(['plain text'], { type: '' });
      return of(createResponseEvent(blob, {}));
    };

    yamlInterceptor(req, handler).subscribe({
      next: (event) => {
        if (event.type === HttpEventType.Response) {
          expect(event.body).toBeNull();
          expect(warnSpy).toHaveBeenCalled();
          done();
        }
      },
      error: done.fail,
    });
  });

  it('empty JSON object body parsed correctly', (done) => {
    const req = createMockRequest({ responseType: 'json' });

    const handler = (_r: HttpRequest<unknown>) => {
      const blob = new Blob(['{}'], { type: 'application/json' });
      return of(createResponseEvent(blob, { 'content-type': 'application/json' }));
    };

    yamlInterceptor(req, handler).subscribe({
      next: (event) => {
        if (event.type === HttpEventType.Response) {
          expect(event.body).toEqual({});
          done();
        }
      },
      error: done.fail,
    });
  });

  it('preserves response headers and status', (done) => {
    const req = createMockRequest({ responseType: 'json' });

    const handler = (_r: HttpRequest<unknown>) => {
      const blob = new Blob(['{"data":"test"}'], { type: 'application/json' });
      return of(new HttpResponse({
        body: blob,
        headers: new HttpHeaders({ 'content-type': 'application/json', 'x-custom': 'header' }),
        status: 201,
        statusText: 'Created',
      }));
    };

    yamlInterceptor(req, handler).subscribe({
      next: (event) => {
        if (event.type === HttpEventType.Response) {
          expect(event.body).toEqual({ data: 'test' });
          expect(event.status).toBe(201);
          expect(event.statusText).toBe('Created');
          expect(event.headers.get('x-custom')).toBe('header');
          done();
        }
      },
      error: done.fail,
    });
  });
});