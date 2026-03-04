/**
 * Electron HTTP Server for Image Serving
 * 
 * Serves local images at: http://localhost:5001/images/{branchId}/{productId}.{ext}
 * Enables local image viewing without needing file:// URLs
 * 
 * Usage:
 * - startImageServer() in app ready
 * - stopImageServer() on app quit
 */

import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CONFIG = {
  PORT: 5001,
  BASE_PATH: path.join(__dirname, '../data/images'), // Serves from /data/images
  ALLOWED_EXTENSIONS: ['jpg', 'jpeg', 'png', 'webp', 'gif'],
  MAX_CACHE_TIME: 86400, // 1 day in seconds
};

let imageServer: http.Server | null = null;

/**
 * Start the image HTTP server
 */
export function startImageServer(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (imageServer) {
      console.warn('[ImageServer] Server already running');
      resolve();
      return;
    }

    imageServer = http.createServer(async (req, res) => {
      try {
        // Only allow GET requests for /images/...
        if (req.method !== 'GET' || !req.url?.startsWith('/images/')) {
          res.writeHead(404, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Not found' }));
          return;
        }

        // Parse request URL
        const urlPath = req.url; // /images/{branchId}/{productId}.{ext}
        const cleanPath = urlPath.replace(/^\/images\//, '').split('?')[0]; // Remove query string

        // Validate path (prevent directory traversal)
        if (cleanPath.includes('..') || cleanPath.includes('//')) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Invalid path' }));
          return;
        }

        // Construct full file path
        const filePath = path.join(CONFIG.BASE_PATH, cleanPath);

        // Ensure file is within allowed directory
        const realPath = path.resolve(filePath);
        const allowedPath = path.resolve(CONFIG.BASE_PATH);

        if (!realPath.startsWith(allowedPath)) {
          res.writeHead(403, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Access denied' }));
          return;
        }

        // Check if file exists
        if (!fs.existsSync(realPath)) {
          console.warn(`[ImageServer] File not found: ${realPath}`);
          res.writeHead(404, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'File not found' }));
          return;
        }

        // Check if it's a file (not directory)
        const stats = fs.statSync(realPath);
        if (!stats.isFile()) {
          res.writeHead(404, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Not a file' }));
          return;
        }

        // Validate file extension
        const ext = path.extname(realPath).substring(1).toLowerCase();
        if (!CONFIG.ALLOWED_EXTENSIONS.includes(ext)) {
          res.writeHead(403, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'File type not allowed' }));
          return;
        }

        // Determine MIME type
        const mimeTypes: Record<string, string> = {
          jpg: 'image/jpeg',
          jpeg: 'image/jpeg',
          png: 'image/png',
          webp: 'image/webp',
          gif: 'image/gif',
        };
        const mimeType = mimeTypes[ext] || 'application/octet-stream';

        // Send file with caching headers
        res.writeHead(200, {
          'Content-Type': mimeType,
          'Content-Length': stats.size,
          'Cache-Control': `public, max-age=${CONFIG.MAX_CACHE_TIME}`,
          'ETag': `"${stats.ino}-${stats.mtime.getTime()}"`,
          'Last-Modified': stats.mtime.toUTCString(),
          'Access-Control-Allow-Origin': '*',
        });

        const fileStream = fs.createReadStream(realPath);
        fileStream.pipe(res);

        fileStream.on('error', (error) => {
          console.error('[ImageServer] Stream error:', error);
          if (!res.headersSent) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Server error' }));
          }
        });
      } catch (error) {
        console.error('[ImageServer] Handler error:', error);
        if (!res.headersSent) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Internal server error' }));
        }
      }
    });

    // Handle errors
    imageServer.on('error', (error) => {
      console.error('[ImageServer] Server error:', error);
      reject(error);
    });

    // Start listening
    imageServer.listen(CONFIG.PORT, '127.0.0.1', () => {
      console.log(`[ImageServer] Running on http://localhost:${CONFIG.PORT}`);
      resolve();
    });

    // Unref to not prevent app from exiting
    if (imageServer.unref) {
      imageServer.unref();
    }
  });
}

/**
 * Stop the image HTTP server
 */
export async function stopImageServer(): Promise<void> {
  return new Promise((resolve) => {
    if (!imageServer) {
      resolve();
      return;
    }

    imageServer.close(() => {
      console.log('[ImageServer] Stopped');
      imageServer = null;
      resolve();
    });

    // Force close after 5 seconds
    setTimeout(() => {
      if (imageServer) {
        (imageServer as any).destroy?.();
        imageServer = null;
      }
      resolve();
    }, 5000);
  });
}

/**
 * Check if image server is running
 */
export function isImageServerRunning(): boolean {
  return imageServer !== null && imageServer.listening;
}

/**
 * Get image server info
 */
export function getImageServerInfo(): {
  running: boolean;
  port: number;
  baseUrl: string;
  basePath: string;
} {
  return {
    running: isImageServerRunning(),
    port: CONFIG.PORT,
    baseUrl: `http://localhost:${CONFIG.PORT}`,
    basePath: CONFIG.BASE_PATH,
  };
}

/**
 * Generate full image URL
 */
export function generateImageUrl(branchId: string, productId: string, ext: string = 'jpg'): string {
  const cleanExt = ext.replace(/^\./g, '').toLowerCase();
  return `http://localhost:${CONFIG.PORT}/images/${branchId}/${productId}.${cleanExt}`;
}
