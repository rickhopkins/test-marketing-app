/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
	plugins: [react()],
	// Relative asset paths: factory products are previewed from a
	// subdirectory, not a domain root. Do not change to an absolute base.
	base: './',
	build: {
		target: 'es2022'
	},
	test: {
		environment: 'jsdom',
		setupFiles: ['./src/test-setup.ts']
	}
});
