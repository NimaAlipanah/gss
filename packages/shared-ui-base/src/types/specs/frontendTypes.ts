import type { PageTabsConfig } from '../components/layout';

export type FrontendSpec = {
    version: number;
    exportedAt: string;
    frontend: {
        slug: string;
        name: string;
        title: string | null;
        description: string | null;
        base_url: string;
        pages: PageTabsConfig[];
    };
};