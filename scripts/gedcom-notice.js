const fs = require('node:fs');
const path = require('node:path');

const read = file => fs.readFileSync(path.join(__dirname, '..', 'src/domain/gedcom7', file), 'utf8');
module.exports = '/*! Structure rules adapted from GEDCOM 7.0.18\n' +
  read('NOTICE') + '\n' + read('LICENSE') + '\n*/';
