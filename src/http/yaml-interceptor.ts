import { HttpEvent, HttpEventType, HttpHandlerFn, HttpRequest } from "@angular/common/http";
import { mergeMap, Observable } from "rxjs";
import * as YAML from 'yaml';

export function yamlInterceptor(req: HttpRequest<unknown>, next: HttpHandlerFn): Observable<HttpEvent<unknown>> {
  if (req.responseType !== 'json')
    return next(req);

  function modifyRequest() {
    return req.clone<Blob>({
      responseType: 'blob',
    });
  }

  return next(modifyRequest())
    .pipe(mergeMap(async event => {
      if (event.type === HttpEventType.Response) {
        const body = <Blob>event.body;
        const text = await body.text();

        let response;
        if (body.type.match(/\/json$/)) {
          response = JSON.parse(text);
        }
        else if (body.type.match(/\/ya?ml$/)) {
          response = YAML.parse(text);
        }

        return event.clone({
          body: response,
        });
      }

      return event;
    }));
}
