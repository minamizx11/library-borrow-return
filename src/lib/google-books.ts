export type GoogleBookItem = {
  googleId: string;
  isbn: string | null;
  title: string;
  author: string;
  publisher: string | null;
  publishedYear: number | null; // ปี พ.ศ.
  pages: number | null;
  coverUrl: string | null;
  description: string;
  category: string;
  rawCategories: string[];
};

type GoogleBooksApiVolume = {
  id: string;
  volumeInfo?: {
    title?: string;
    subtitle?: string;
    authors?: string[];
    publisher?: string;
    publishedDate?: string;
    pageCount?: number;
    description?: string;
    categories?: string[];
    imageLinks?: {
      thumbnail?: string;
      smallThumbnail?: string;
      small?: string;
      medium?: string;
      large?: string;
      extraLarge?: string;
    };
    industryIdentifiers?: Array<{
      type?: string;
      identifier?: string;
    }>;
  };
};

type GoogleBooksApiResponse = {
  totalItems?: number;
  items?: GoogleBooksApiVolume[];
};

export const SHELF_BY_CATEGORY: Record<string, string> = {
  คอมพิวเตอร์และดิจิทัล: "คอมพิวเตอร์ ชั้น 1 / A-GB",
  ช่างอุตสาหกรรม: "ช่างอุตสาหกรรม ชั้น 2 / B-GB",
  บัญชีและการตลาด: "บัญชีและการตลาด ชั้น 3 / C-GB",
  ความรู้ทั่วไป: "ความรู้ทั่วไป ชั้น 4 / D-GB",
};

/**
 * แปลง URL รูปปกจาก http เป็น https, ลบพารามิเตอร์ edge=curl และเลือกความละเอียดสูงสุดเท่าที่มี
 */
export function normalizeGoogleCoverUrl(
  imageLinks?: {
    thumbnail?: string;
    smallThumbnail?: string;
    small?: string;
    medium?: string;
    large?: string;
    extraLarge?: string;
  }
): string | null {
  const raw =
    imageLinks?.extraLarge ||
    imageLinks?.large ||
    imageLinks?.medium ||
    imageLinks?.small ||
    imageLinks?.thumbnail ||
    imageLinks?.smallThumbnail;
  if (!raw) return null;
  let url = raw
    .replace(/^http:\/\//i, "https://")
    .replace(/&edge=curl/gi, "");
  // ปรับ zoom=1/5 ให้เป็น zoom=2 เพื่อความคมชัดบนหน้า /books
  if (url.includes("books.google.com/books/content") && /([?&])zoom=[015]\b/.test(url)) {
    url = url.replace(/([?&])zoom=[015]\b/, "$1zoom=2");
  }
  return url;
}

/**
 * แปลงปีที่พิมพ์จาก ค.ศ. เป็น พ.ศ.
 */
export function parseThaiPublishedYear(publishedDate?: string): number | null {
  if (!publishedDate) return null;
  const match = publishedDate.match(/^(\d{4})/);
  if (!match) return null;
  const year = Number(match[1]);
  if (!Number.isFinite(year) || year < 1800) return null;
  // ถ้า Google ส่งมาเป็นปี พ.ศ. อยู่แล้ว (> 2400) ให้ใช้ตามนั้นเลย
  return year > 2400 ? year : year + 543;
}

/**
 * ดึงเลข ISBN-13 (หรือ ISBN-10 ถ้าไม่มี ISBN-13)
 */
export function extractIsbn(
  identifiers?: Array<{ type?: string; identifier?: string }>
): string | null {
  if (!identifiers?.length) return null;
  const isbn13 = identifiers.find((id) => id.type === "ISBN_13")?.identifier;
  if (isbn13) return isbn13.trim();
  const isbn10 = identifiers.find((id) => id.type === "ISBN_10")?.identifier;
  return isbn10 ? isbn10.trim() : null;
}

/**
 * จัดหมวดหมู่หนังสือจาก Google Books ให้ตรงกับหมวดหมู่ของห้องสมุด วก.กันตัง
 */
export function mapToLibraryCategory(
  hintCategory: string | undefined,
  title: string,
  rawCategories: string[] = []
): string {
  if (hintCategory && SHELF_BY_CATEGORY[hintCategory]) {
    return hintCategory;
  }

  const text = `${title} ${rawCategories.join(" ")}`.toLowerCase();

  if (
    /คอมพิวเตอร์|ไพธอน|python|sql|ฐานข้อมูล|เว็บ|เขียนโปรแกรม|ดิจิทัล|network|เครือข่าย|java|javascript|excel|ai|software|programming|computer/.test(
      text
    )
  ) {
    return "คอมพิวเตอร์และดิจิทัล";
  }

  if (
    /ไฟฟ้า|อิเล็กทรอนิกส์|ช่าง|เขียนแบบ|เครื่องยนต์|ยานยนต์|กลศาสตร์|ไฮดรอลิก|นิวแมติกส์|เชื่อม|ก่อสร้าง|อุตสาหกรรม|engineering|electric/.test(
      text
    )
  ) {
    return "ช่างอุตสาหกรรม";
  }

  if (
    /บัญชี|การตลาด|ธุรกิจ|การขาย|เศรษฐศาสตร์|ภาษี|บริหาร|การเงิน|โลจิสติกส์|accounting|marketing|business|management/.test(
      text
    )
  ) {
    return "บัญชีและการตลาด";
  }

  return "ความรู้ทั่วไป";
}

function cleanDescription(text: string | undefined, title: string): string {
  const cleaned = (text ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (cleaned.length >= 10) return cleaned;
  return `หนังสือ “${title}” นำเข้าจากฐานข้อมูล Google Books สำหรับการสืบค้นและยืม–คืนในห้องสมุดวิทยาลัยการอาชีพกันตัง`;
}

/**
 * ค้นหาหนังสือภาษาไทยจาก Google Books API (ไม่ต้องใช้ API Key สำหรับการใช้งานทั่วไป)
 * หากมี environment variable GOOGLE_BOOKS_API_KEY จะส่งไปช่วยเพิ่มโควตาให้อัตโนมัติ
 */
export async function searchGoogleBooks(options: {
  query: string;
  category?: string;
  maxResults?: number;
  startIndex?: number;
  langRestrict?: string;
  retries?: number;
}): Promise<GoogleBookItem[]> {
  const query = options.query.trim();
  if (!query) return [];

  const maxResults = Math.min(Math.max(options.maxResults ?? 12, 1), 40);
  const startIndex = Math.max(options.startIndex ?? 0, 0);
  const params = new URLSearchParams({
    q: query,
    printType: "books",
    maxResults: String(maxResults),
    startIndex: String(startIndex),
  });

  if (options.langRestrict !== "") {
    params.set("langRestrict", options.langRestrict ?? "th");
  }

  const apiKey = process.env.GOOGLE_BOOKS_API_KEY?.trim();
  if (apiKey) {
    params.set("key", apiKey);
  }

  const url = `https://www.googleapis.com/books/v1/volumes?${params.toString()}`;
  const maxRetries = options.retries ?? 3;
  let response: Response | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    response = await fetch(url, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });

    if (response.status === 429 && attempt < maxRetries) {
      const waitMs = 1500 * Math.pow(2, attempt);
      await new Promise((r) => setTimeout(r, waitMs));
      continue;
    }
    break;
  }

  if (!response || !response.ok) {
    throw new Error(`Google Books API ตอบกลับสถานะ ${response?.status ?? "unknown"}`);
  }

  const data = (await response.json()) as GoogleBooksApiResponse;
  const items = data.items ?? [];

  return items
    .map((vol): GoogleBookItem | null => {
      const info = vol.volumeInfo;
      const baseTitle = info?.title?.trim();
      if (!baseTitle) return null;

      const title = info?.subtitle?.trim()
        ? `${baseTitle}: ${info.subtitle.trim()}`
        : baseTitle;
      const rawCategories = info?.categories ?? [];
      const category = mapToLibraryCategory(options.category, title, rawCategories);

      return {
        googleId: vol.id,
        isbn: extractIsbn(info?.industryIdentifiers),
        title,
        author: info?.authors?.length ? info.authors.join(", ") : "ไม่ระบุผู้แต่ง",
        publisher: info?.publisher?.trim() || null,
        publishedYear: parseThaiPublishedYear(info?.publishedDate),
        pages: typeof info?.pageCount === "number" && info.pageCount > 0 ? info.pageCount : null,
        coverUrl: normalizeGoogleCoverUrl(info?.imageLinks),
        description: cleanDescription(info?.description, title),
        category,
        rawCategories,
      };
    })
    .filter((item): item is GoogleBookItem => item !== null);
}
