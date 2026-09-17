import { HttpEvent, HttpEventType, HttpHandlerFn, HttpRequest } from "@angular/common/http";
import { mergeMap, Observable } from "rxjs";
import * as YAML from 'yaml';

export function yamlInterceptor(req: HttpRequest<unknown>, next: HttpHandlerFn): Observable<HttpEvent<unknown>> {
  if (req.responseType !== 'json')
    return next(req);

  function modifyRequest() {
    // We must request blob so that we can parse it manually (if json was kept, they already try to parse and fail).
    return req.clone<Blob>({
      responseType: 'blob',
    });
  }

  return next(modifyRequest()).pipe(
    mergeMap(async event => {
      if (event.type === HttpEventType.Response) {
        const body = <Blob>event.body;

        async function text() {
          return await body.text();
        }

        let response;
        if (body.type.match(/\/json$/)) {
          response = JSON.parse(await text());
        }
        else if (body.type.match(/\/ya?ml$/)) {
          response = YAML.parse(await text());
        }
        else {
          console.warn('Could not parse response: content-type not supported: %s', body.type);
          response = null;
        }

        return event.clone({
          body: response,
        });
      }

      return event;
    }));
}
