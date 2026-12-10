// src/app/api/image-proxy/route.ts
import { NextRequest, NextResponse } from 'next/server';

const SUPABASE_ORIGIN = 'https://oithqkjlvdgwlaumcibf.supabase.co';
const STORAGE_PUBLIC_PATH = '/storage/v1/object/public/';

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const path = searchParams.get('path');
  
  if (!path) {
    return new NextResponse('Missing path parameter', { status: 400 });
  }

  try {
    let storageObjectPath: string;
    const decodedPath = decodeURIComponent(path);

    if (decodedPath.startsWith('http://') || decodedPath.startsWith('https://')) {
      const sourceUrl = new URL(decodedPath);
      if (
        sourceUrl.origin !== SUPABASE_ORIGIN ||
        sourceUrl.search ||
        sourceUrl.hash ||
        !sourceUrl.pathname.startsWith(STORAGE_PUBLIC_PATH)
      ) {
        return new NextResponse('Invalid image path', { status: 400 });
      }

      storageObjectPath = decodeURIComponent(
        sourceUrl.pathname.slice(STORAGE_PUBLIC_PATH.length),
      );
    } else {
      storageObjectPath = `produtos/${decodedPath}`;
    }

    const pathSegments = storageObjectPath.split('/');
    if (
      pathSegments.length < 2 ||
      pathSegments.some((segment) => !segment || segment === '.' || segment === '..')
    ) {
      return new NextResponse('Invalid image path', { status: 400 });
    }

    const originalUrl = `${SUPABASE_ORIGIN}${STORAGE_PUBLIC_PATH}${pathSegments
      .map(encodeURIComponent)
      .join('/')}`;

    const response = await fetch(originalUrl, {
      headers: {
        'User-Agent': 'RiosOutlet-ImageProxy/1.0',
      },
    });

    if (!response.ok) {
      console.error(`Image proxy error: ${response.status} for ${originalUrl}`);
      // Retorna uma imagem placeholder 1x1 transparente em vez de erro
      const placeholderSvg = `<svg width="1" height="1" xmlns="http://www.w3.org/2000/svg"/>`;
      return new NextResponse(placeholderSvg, {
        status: 200,
        headers: {
          'Content-Type': 'image/svg+xml',
          'Cache-Control': 'public, max-age=3600',
        },
      });
    }

    // Obtém o buffer da imagem
    const imageBuffer = await response.arrayBuffer();
    
    // Determina o content-type
    const contentType = response.headers.get('content-type') || 'image/jpeg';
    
    // Cache agressivo - 1 ano para URLs estáveis
    return new NextResponse(imageBuffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'CDN-Cache-Control': 'public, max-age=31536000, immutable',
        'Vercel-CDN-Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch (error) {
    console.error('Image proxy error:', error);
    // Retorna placeholder em caso de erro
    const placeholderSvg = `<svg width="100" height="100" xmlns="http://www.w3.org/2000/svg"><rect width="100" height="100" fill="#f3f4f6"/><text x="50" y="50" text-anchor="middle" dy=".3em" fill="#9ca3af" font-size="12">Erro</text></svg>`;
    return new NextResponse(placeholderSvg, {
      status: 200,
      headers: {
        'Content-Type': 'image/svg+xml',
        'Cache-Control': 'public, max-age=3600',
      },
    });
  }
}