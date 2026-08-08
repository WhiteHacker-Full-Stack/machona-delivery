const path = require('path');

const variantName = process.env.MACHONA_VARIANT;

if (!variantName) {
  throw new Error('MACHONA_VARIANT is required');
}

const variants = {
  client: {
    productName: 'Machona Client',
    appId: 'uz.machona.desktop.client',
    executableName: 'MachonaClient',
    artifactBase: 'machona-client',
  },
  seller: {
    productName: 'Machona Seller',
    appId: 'uz.machona.desktop.seller',
    executableName: 'MachonaSeller',
    artifactBase: 'machona-seller',
  },
  courier: {
    productName: 'Machona Courier',
    appId: 'uz.machona.desktop.courier',
    executableName: 'MachonaCourier',
    artifactBase: 'machona-courier',
  },
};

const variant = variants[variantName];

if (!variant) {
  throw new Error(`Unsupported variant: ${variantName}`);
}

module.exports = {
  appId: variant.appId,
  productName: variant.productName,
  directories: {
    output: path.join(__dirname, 'release', variantName),
    buildResources: path.join(__dirname, 'build'),
  },
  files: [
    'src/**/*',
    '.build/**/*',
    'package.json',
  ],
  extraMetadata: {
    name: variant.executableName.toLowerCase(),
  },
  asar: true,
  mac: {
    target: [
      {
        target: 'dmg',
        arch: ['arm64'],
      },
    ],
    category: 'public.app-category.business',
    icon: undefined,
    identity: null,
    hardenedRuntime: false,
    artifactName: `${variant.artifactBase}-desktop-\${version}-\${arch}.\${ext}`,
  },
  dmg: {
    writeUpdateInfo: false,
  },
  win: {
    target: [
      {
        target: 'portable',
        arch: ['x64'],
      },
    ],
    signAndEditExecutable: false,
    icon: undefined,
    artifactName: `${variant.artifactBase}-desktop-\${version}-\${arch}.\${ext}`,
  },
  portable: {
    artifactName: `${variant.artifactBase}-desktop-\${version}-\${arch}.\${ext}`,
  },
  npmRebuild: false,
};
