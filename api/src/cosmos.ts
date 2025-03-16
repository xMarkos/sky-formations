import process = require('process');
import { CosmosClient } from '@azure/cosmos'
import { randomInt } from 'crypto';

const cosmosSettings = {
    connectionString: process.env['CosmosDB.ConnectionString']!,
    database: process.env['CosmosDB.Database']!,
};

export const client = new CosmosClient(cosmosSettings.connectionString);
const db0 = client.database(cosmosSettings.database);

export const db = {
    db: db0,
    JumpPlans: db0.container('JumpPlans'),
};

export function stripEntity(entity: any) {
    const { _rid, _self, _etag, _attachments, _ts, ...result } = entity;
    return result;
}

const idCharPool = Buffer.from('abcdefghjkmnpqrstuvwxyz0123456789', 'ascii');

export function generateId(length: number = 5, pool: Buffer = idCharPool): string {
    const result = Buffer.alloc(length, 0, 'ascii');

    for (let i = 0; i < length; i++) {
        result[i] = pool[randomInt(pool.length)];
    }

    return result.toString('ascii');
}
