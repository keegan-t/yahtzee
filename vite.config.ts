import { defineConfig } from "vite";

export default defineConfig({
  server: {
    proxy: {
      "/api/osyp": {
        target: "https://www-set.win.tue.nl",
        changeOrigin: true,
        rewrite: () => "/~wstomv/misc/yahtzee/osyp.php",
      },
    },
  },
});
