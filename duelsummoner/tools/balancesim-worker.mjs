// One worker thread of tools/balancesim.mjs --jobs J: plays the runs it is handed and posts each row back.
import { parentPort } from 'node:worker_threads';
import { runOne } from './balancesim.mjs';
parentPort.on('message', cfg => parentPort.postMessage(runOne(cfg)));
