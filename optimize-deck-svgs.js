#!/usr/bin/env node

import {readdir, readFile, writeFile, mkdir} from 'fs/promises';
import {join, dirname} from 'path';
import {optimize} from 'svgo';
import {fileURLToPath} from 'url';

const currentFile = fileURLToPath(import.meta.url);
const currentDir = dirname(currentFile);

const inputDir = join(currentDir, 'app/assets/svg/deck');
const outputDir = join(currentDir, 'app/assets/svg/deck-optimized');

// SVGO configuration
const svgoConfig = {
  multipass: true,
  js2svg: {indent: 2, pretty: true},
  plugins: [
    {
      name: 'preset-default',
      params: {
        overrides: {
          // Keep IDs for symbol references
          cleanupIds: {
            remove: false,
            minify: false,
          },
        },
      },
    },
    // Keep viewBox attributes (must be separate from preset-default)
    {
      name: 'removeViewBox',
      active: false,
    },
    'convertStyleToAttrs',
    // Remove Inkscape and Sodipodi attributes
    {
      name: 'removeAttrs',
      params: {
        attrs: '(inkscape|sodipodi|font-family):*',
      },
    },
  ],
};

const optimizeSVGFiles = async function() {
  try {
    // Create output directory if it doesn't exist
    await mkdir(outputDir, {recursive: true});

    // Read all files from the deck directory
    const files = await readdir(inputDir);
    const svgFiles = files.filter((file) => file.endsWith('.svg'));

    console.log(`Found ${svgFiles.length} SVG files to optimize...\n`);

    let optimizedCount = 0;
    let totalOriginalSize = 0;
    let totalOptimizedSize = 0;

    for (const file of svgFiles) {
      const inputPath = join(inputDir, file);
      const outputPath = join(outputDir, file);

      try {
        // Read the original file
        // eslint-disable-next-line no-await-in-loop
        const originalContent = await readFile(inputPath, 'utf8');
        const originalSize = Buffer.byteLength(originalContent, 'utf8');

        // Optimize with SVGO
        const result = optimize(originalContent, {
          path: inputPath,
          ...svgoConfig,
        });

        if (result.error) {
          console.error(`Error optimizing ${file}:`, result.error);
          continue;
        }

        // Write optimized file
        // eslint-disable-next-line no-await-in-loop
        await writeFile(outputPath, result.data, 'utf8');
        const optimizedSize = Buffer.byteLength(result.data, 'utf8');

        const reduction = ((1 - optimizedSize / originalSize) * 100).toFixed(1);
        const originalKB = (originalSize / 1024).toFixed(2);
        const optimizedKB = (optimizedSize / 1024).toFixed(2);

        console.log(`✓ ${file}`);
        console.log(`  ${originalKB} KB → ${optimizedKB} KB (${reduction}% reduction)`);

        optimizedCount++;
        totalOriginalSize += originalSize;
        totalOptimizedSize += optimizedSize;
      } catch (error) {
        console.error(`Error processing ${file}:`, error.message);
      }
    }

    console.log(`\n${'='.repeat(50)}`);
    console.log(`Optimized ${optimizedCount} of ${svgFiles.length} files`);
    const totalReduction = ((1 - totalOptimizedSize / totalOriginalSize) * 100).toFixed(1);
    const totalOriginalKB = (totalOriginalSize / 1024).toFixed(2);
    const totalOptimizedKB = (totalOptimizedSize / 1024).toFixed(2);

    console.log(`Total: ${totalOriginalKB} KB → ${totalOptimizedKB} KB (${totalReduction}% reduction)`);
    console.log(`Output directory: ${outputDir}`);
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
};

optimizeSVGFiles();
