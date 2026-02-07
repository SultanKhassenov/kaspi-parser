const test = require("node:test");
const assert = require("node:assert/strict");
const cheerio = require("cheerio");
const { __test } = require("../backend/services/parser");

const sampleHtml = `
<!doctype html>
<html>
<head>
  <script type="application/ld+json">{
    "@context": "https://schema.org",
    "@type": "Product",
    "name": "Test Product",
    "image": ["https://example.com/a.jpg"],
    "offers": [
      { "price": 1000, "seller": { "name": "Seller A" } },
      { "price": 2000, "seller": { "name": "Seller B" } }
    ]
  }</script>
</head>
<body>
  <h1>Test Product</h1>
</body>
</html>
`;

test("parses ld+json product info", () => {
  const $ = cheerio.load(sampleHtml);
  const ld = __test.parseLdJson($);
  const { title, images, sellers } = __test.extractFromLdJson(ld);

  assert.equal(title, "Test Product");
  assert.equal(images[0], "https://example.com/a.jpg");
  assert.equal(sellers.length, 2);
  assert.deepEqual(sellers[0], { name: "Seller A", price: 1000 });
});
