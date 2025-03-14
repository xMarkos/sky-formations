import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";

app.http('hello', {
    methods: ['GET', 'POST'],
    authLevel: 'anonymous',
    handler: async function (request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
        context.log(`Http function processed request for url "${request.url}"`);
        return {
            body: 'Hello, world. It worked!',
        };
    },
});
