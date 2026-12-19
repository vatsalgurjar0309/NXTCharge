/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_MAP_STYLE_URL?: string;
  readonly VITE_MOCK_AUTH?: string;
  readonly VITE_MOCK_CHARGERS?: string;
  readonly VITE_MOCK_VEHICLES?: string;
  readonly VITE_MOCK_BOOKINGS?: string;
  readonly VITE_MOCK_NOTIFICATIONS?: string;
  readonly VITE_MOCK_IMPACT?: string;
  readonly VITE_MOCK_SPACES?: string;
  readonly VITE_MOCK_HOST_APPROVAL?: string;
  readonly VITE_MOCK_PAYMENTS?: string;
  readonly VITE_MOCK_REVIEWS?: string;
  readonly VITE_MOCK_INSPECTIONS?: string;
  readonly VITE_MOCK_ADMIN_EXTRAS?: string;
  readonly VITE_MOCK_VERIFICATION?: string;
  readonly VITE_MOCK_DISPUTES?: string;
  readonly VITE_MOCK_ASSISTANT?: string;
  readonly VITE_MOCK_SUPPORT?: string;
  readonly VITE_MOCK_UPLOADS?: string;
  readonly VITE_MOCK_ENQUIRIES?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module "*.geojson?raw" {
  const content: string;
  export default content;
}

declare module "*?url" {
  const url: string;
  export default url;
}
