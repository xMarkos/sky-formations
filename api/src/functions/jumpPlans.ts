import { app, HttpRequest, HttpResponseInit, InvocationContext } from "@azure/functions";
import { db, generateId, stripEntity } from '../cosmos';
import { mapArray } from "../typeUtils";
import { JumpPlan, CreateJumpPlanRequest, UpdateJumpPlanRequest } from "../models";

app.get('getJumpPlan', {
    route: 'plans/{id}',
    authLevel: 'anonymous',
    handler: async function (request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
        const id = request.params['id'];
        const item = await db.JumpPlans.item(id, id).read();

        return {
            status: 200,
            jsonBody: stripEntity(item.resource),
        };
    }
});

app.put('putJumpPlan', {
    route: 'plans/{id}',
    authLevel: 'anonymous',
    handler: async function (request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
        const id = request.params['id'];
        const payload = <UpdateJumpPlanRequest>await request.json();

        const item =
            await db.JumpPlans.item(id, id).patch({
                operations: [
                    {
                        op: 'set',
                        path: '/jumps',
                        value: payload.jumps,
                    },
                ],
            });

        return {
            status: 202,
            jsonBody: stripEntity(item.resource),
        };
    },
});

app.post('postJumpPlan', {
    route: 'plans',
    authLevel: 'anonymous',
    handler: async function (request: HttpRequest, context: InvocationContext): Promise<HttpResponseInit> {
        const payload = <CreateJumpPlanRequest>await request.json();

        const data: JumpPlan = {
            id: generateId(),
            owner: '',
            jumps: mapArray(payload.jumps, x => ({
                figures: mapArray(x.figures, x => ({
                    pool: x.pool,
                    figure: x.figure,
                })),
            })),
        };

        const item =
            await db.JumpPlans.items.create(data);

        return {
            status: 201,
            headers: [
                ['Location', `plans/${item.item.id}`],
            ],
            jsonBody: stripEntity(item.resource),
        };
    },
});
