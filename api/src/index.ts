import { app } from '@azure/functions';

app.setup({
    enableHttpStream: true,
});

// Exception handler.
// It looks like unhandled exceptions are not done correctly in azure functions.
// Anything that has context.error set, will not make it to the calling client.
// Therefore we "remove" the error, log it manually, and return an error to the API.
app.hook.postInvocation(context => {
    if (context.result == null) {
        if (context.error != null) {
            const error = <Error>context.error;
            context.invocationContext.error(error);
            context.error = null;
            context.result = {
                status: '500',
                jsonBody: {
                    message: 'Function ended with an unhandled error.',
                    error: {
                        name: error.name,
                        message: error.message,
                        stack: error.stack,
                    },
                },
            };
        } else {
            context.result = {
                status: '500',
                jsonBody: {
                    message: 'Function didn\'t provide any result.',
                },
            };
        }
    }
});