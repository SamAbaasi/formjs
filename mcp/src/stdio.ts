#!/usr/bin/env node
/**
 * Local server over stdio. FIELD_GUIDE_DOCS = a folder with the docs (public/docs of a
 * checkout); without it the docs are read from the public site.
 */
import { readFile } from 'node:fs/promises';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { docsFromFolder, docsFromSite } from './docs';
import { createServer } from './server';

const folder = process.env.FIELD_GUIDE_DOCS;
const docs = folder ? docsFromFolder(folder, readFile) : docsFromSite(process.env.FIELD_GUIDE_SITE);
serveStdio(() => createServer(docs), { onerror: (e) => console.error(String(e?.message || e)) });
