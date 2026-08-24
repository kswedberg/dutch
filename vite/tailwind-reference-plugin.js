import {resolve} from 'node:path';
import {createFilter} from 'vite';

const resolveFn = (fn, ...args) => Promise.resolve(fn instanceof Function ? fn(args) : fn);

/**
 * Applies the `@reference` directive to vue files that use `@apply` in their styles.
 * @returns {import('vite').Plugin}
 */
export const tailwindReferencePlugin = (cssFile = 'app/assets/css/main.css') => {
  let root, fileFilter;

  const getReferenceStr = (reference) => {
    const ref = Array.isArray(reference) ? reference : [reference];

    return ref
    .reduce((acc, file) => {
      return `${acc}\n@reference "${resolve(root, file)}";`;
    }, '');
  };

  return {
    name: 'tailwind-reference-plugin',
    enforce: 'pre',
    configResolved: (config) => {
      root = config.root;
      fileFilter = createFilter([/\.vue\?.*type=style/], [], {resolve: 'root'});

      config.build.rollupOptions.onwarn = (warning, warn) => {
        if (['SOURCEMAP_BROKEN', 'UNUSED_EXTERNAL_IMPORT'].includes(warning.code)) {
          return;
        }

        warn(warning);
      };
    },
    transform: async(code, id) => {
      if (!fileFilter(id) || !code.includes('@apply ')) {
        return code;
      }

      return {
        code: `${getReferenceStr(await resolveFn(cssFile, code, id))}${code}`,
        map: {mappings: ''},
      };
    },
  };
};
