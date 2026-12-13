const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const roleProfiles = require("../role-profiles.js");
const cvSourceDir = path.join(__dirname, "..", "templates", "root");
const localCvChecks = { skip: !fs.existsSync(cvSourceDir) };

const expectedRoles = ["ai", "ds", "da", "de"];
const expectedProjects = [
  "fmcg-multi-country-sales",
  "fnb-supply-chain",
  "xom-bank",
  "smart-class",
  "clen",
  "dagpt",
  "cacao-shield",
  "fraud-detection",
  "parking-slot",
  "heart-disease",
  "vnstock-ai",
  "insurance-ops",
  "giaongon",
  "nile-sales",
];

test("defines exactly the four supported application roles", () => {
  assert.deepEqual(Object.keys(roleProfiles).sort(), expectedRoles.sort());
});

test("every role has complete bilingual content and a distinct CV asset", () => {
  const cvLinks = new Set();

  Object.values(roleProfiles).forEach((profile) => {
    assert.match(profile.cvHref, /^assets\/Le_Hoang_Gia_Vi_CV_[A-Za-z_]+\.pdf$/);
    cvLinks.add(profile.cvHref);

    ["en", "vi"].forEach((language) => {
      const copy = profile.copy[language];
      assert.ok(copy.hero.titlePrimary.length > 10);
      assert.ok(copy.about.points.every((point) => Array.isArray(point) && point[0] && point[1]));
      assert.equal(copy.expertise.cards.length, 3);
      assert.ok(copy.projects.title.length > 10);
    });
  });

  assert.equal(cvLinks.size, expectedRoles.length);
});

test("each role ranks all 14 projects exactly once", () => {
  Object.entries(roleProfiles).forEach(([role, profile]) => {
    assert.deepEqual(Object.keys(profile.projectPriorities).sort(), [...expectedProjects].sort());
    assert.deepEqual(
      Object.values(profile.projectPriorities).sort((a, b) => a - b),
      Array.from({ length: 14 }, (_, index) => index + 1),
    );
  });
});

test("project priorities reflect each role's strongest evidence", () => {
  assert.equal(roleProfiles.ai.projectPriorities["vnstock-ai"], 1);
  assert.equal(roleProfiles.ai.projectPriorities.dagpt, 2);
  assert.equal(roleProfiles.ds.projectPriorities["fraud-detection"], 1);
  assert.equal(roleProfiles.da.projectPriorities["fmcg-multi-country-sales"], 1);
  assert.equal(roleProfiles.da.projectPriorities["fnb-supply-chain"], 2);
  assert.equal(roleProfiles.da.projectPriorities["xom-bank"], 3);
  assert.equal(roleProfiles.da.projectPriorities["insurance-ops"], 4);
  assert.equal(roleProfiles.de.projectPriorities["xom-bank"], 1);
  assert.equal(roleProfiles.de.projectPriorities["fmcg-multi-country-sales"], 2);
  assert.equal(roleProfiles.de.projectPriorities["fnb-supply-chain"], 3);
  assert.equal(roleProfiles.de.projectPriorities["fraud-detection"], 4);
});

test("role project descriptions match each role's positioning", () => {
  assert.match(roleProfiles.ai.copy.en.projects.descriptions["vnstock-ai"], /LLM\/RAG workflow/);
  assert.match(roleProfiles.ds.copy.en.projects.descriptions["fraud-detection"], /Modeled highly imbalanced/);
  assert.match(roleProfiles.da.copy.en.projects.descriptions["fmcg-multi-country-sales"], /planning priorities/);
  assert.match(roleProfiles.de.copy.en.projects.descriptions["xom-bank"], /SQL-to-Power BI data pipeline/);

  Object.values(roleProfiles).forEach((profile) => {
    ["en", "vi"].forEach((language) => {
      assert.ok(Object.keys(profile.copy[language].projects.descriptions).length >= 4);
    });
  });
});

test("project descriptions cache defaults before applying saved language", () => {
  const script = fs.readFileSync(path.join(__dirname, "..", "script.js"), "utf8");
  const savedLanguageRead = script.indexOf("savedLanguage = window.localStorage.getItem");
  const fallbackCache = script.indexOf("card.dataset.defaultDescriptionEn =");
  const savedLanguageApplied = script.indexOf("if (savedLanguage === \"vi\") setLanguage(\"vi\")");

  assert.ok(savedLanguageRead >= 0);
  assert.ok(fallbackCache > savedLanguageRead);
  assert.ok(savedLanguageApplied > fallbackCache);
});

test("the AI CV features VNStock first and excludes Xóm Bank", localCvChecks, () => {
  const tex = fs.readFileSync(
    path.join(cvSourceDir, "LeHoangGiaVi_CV_AI_Engineer.tex"),
    "utf8",
  );
  const vnstock = tex.indexOf("\\projectentry{VNSTOCK AI ANALYST}");
  const dagpt = tex.indexOf("\\projectentry{DAGPT}");
  const smartClass = tex.indexOf("\\projectentry{SMART CLASS");
  assert.ok(vnstock >= 0, "Missing VNStock project");
  assert.ok(vnstock < dagpt && dagpt < smartClass);
  assert.doesNotMatch(tex, /X[ÓÃ]M BANK/);
});

test("the DA CV leads with FMCG business insight and excludes fraud detection", localCvChecks, () => {
  const tex = fs.readFileSync(
    path.join(cvSourceDir, "LeHoangGiaVi_CV_Data_Analyst.tex"),
    "utf8",
  );
  const fmcg = tex.indexOf("\\projectentry{FMCG MULTI-COUNTRY SALES ANALYTICS}");
  const xomBank = tex.indexOf("\\projectentry{XÓM BANK");

  assert.ok(fmcg >= 0 && fmcg < xomBank, "FMCG must be the first DA project");
  assert.match(tex, /top 20\\% of SKUs generated 50\.04\\% of net sales/);
  assert.match(tex, /Prioritize availability of high-value SKUs/);
  assert.doesNotMatch(tex, /CREDIT CARD FRAUD DETECTION/);
  assert.doesNotMatch(tex, /DAGPT/);
  assert.match(tex, /INSURANCEOPS/);
  assert.match(tex, /13,846 insurance complaints/);
  assert.match(tex, /31\.42\\%/);
  assert.match(tex, /1,697 customers had no observed transactions/);
  assert.match(tex, /holdout test using first-transaction rate/);
  assert.doesNotMatch(tex, /InsuranceOps_Project_Report|Report PDF/);
  Object.values(roleProfiles.da.projectLinks)
    .filter(([url]) => !url.includes("F-B-Supply-Chain"))
    .forEach(([url]) => assert.ok(tex.includes("\\cvlink{" + url + "}{Portfolio}"), url));
  assert.doesNotMatch(tex, /GitHub:|https:\/\/github\.com\/lehoanggiavi\/(?:Banking|F-B-Supply-Chain|FMCGMultiCountrySalesDataset)/);
});

test("DA project titles link only to available deployed sites", () => {
  const links = roleProfiles.da.projectLinks;
  assert.deepEqual(Object.keys(links), ["fmcg-multi-country-sales", "fnb-supply-chain", "xom-bank", "insurance-ops"]);
  assert.equal(links["xom-bank"][0], "https://lehoanggiavi.github.io/Banking/");
  assert.equal(links["fnb-supply-chain"][0], "https://lehoanggiavi.github.io/F-B-Supply-Chain/");
  assert.equal(links["insurance-ops"][0], "https://lehoanggiavi.github.io/Insurance/");
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const insuranceCard = html.match(/<article aria-label="InsuranceOps"[\s\S]*?<\/article>/)[0];
  assert.match(insuranceCard, /href="https:\/\/lehoanggiavi\.github\.io\/Insurance\/"/);
  assert.match(insuranceCard, /href="https:\/\/github\.com\/lehoanggiavi\/Insurance"/);
  assert.ok(fs.existsSync(path.join(__dirname, "..", "images/projects/insurance-ops-cover.png")));
  ["en", "vi"].forEach((language) => {
    assert.ok(roleProfiles.da.copy[language].projects.descriptions["insurance-ops"]);
    assert.equal(roleProfiles.da.copy[language].projects.descriptions.dagpt, undefined);
  });
});

test("the Data Engineer CV leads with banking data and AWS pipeline evidence", localCvChecks, () => {
  const tex = fs.readFileSync(
    path.join(cvSourceDir, "LeHoangGiaVi_CV_Data_Engineer.tex"),
    "utf8",
  );
  const xomBank = tex.indexOf("\\projectentry{XÓM BANK");
  const fmcg = tex.indexOf("\\projectentry{FMCG MULTI-COUNTRY SALES ANALYTICS}");
  const fnb = tex.indexOf("\\projectentry{F\\&B SUPPLY CHAIN PERFORMANCE DASHBOARD}");

  assert.ok(xomBank >= 0 && xomBank < fmcg && fmcg < fnb);
  assert.match(tex, /API Gateway, Lambda, Kinesis and SageMaker/);
  assert.match(tex, /Firehose-to-S3 prediction history/);
  assert.doesNotMatch(tex, /PL\/SQL|Spark|Hadoop|Kafka|Flink|Airflow|Talend|SSIS/);
});

test("the published page loads role data before its behavior and exposes all role controls", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const script = fs.readFileSync(path.join(__dirname, "..", "script.js"), "utf8");
  const profilesScript = html.indexOf('<script src="role-profiles.js"></script>');
  const behaviorScript = html.indexOf('<script src="script.js"></script>');

  assert.ok(profilesScript >= 0 && profilesScript < behaviorScript);
  expectedRoles.forEach((role) => {
    assert.match(html, new RegExp(`data-role="${role}"`));
  });
  expectedProjects.forEach((project) => {
    assert.match(html, new RegExp(`data-project-id="${project}"`));
  });
  assert.equal((html.match(/data-project-id=/g) || []).length, 14);
  assert.ok(fs.existsSync(path.join(__dirname, "..", "images/editorial/giaongon-cover.webp")));
  assert.match(
    html,
    /<article aria-label="F&amp;B Supply Chain"[\s\S]*?src="images\/editorial\/fnb-supply-chain-cover\.webp"/,
  );
  const fnbCover = path.join(__dirname, "..", "images", "editorial", "fnb-supply-chain-cover.webp");
  assert.ok(fs.existsSync(fnbCover), "Missing F&B Supply Chain project cover");
  assert.equal(fs.readFileSync(fnbCover).subarray(8, 12).toString(), "WEBP");
  assert.match(
    html,
    /<article aria-label="FMCG Multi-Country Sales"[\s\S]*?src="images\/editorial\/fmcg-multi-country-sales-cover\.webp"/,
  );
  const fmcgCover = path.join(__dirname, "..", "images", "editorial", "fmcg-multi-country-sales-cover.webp");
  assert.ok(fs.existsSync(fmcgCover), "Missing FMCG Multi-Country Sales project cover");
  assert.equal(fs.readFileSync(fmcgCover).subarray(8, 12).toString(), "WEBP");
  assert.match(script, /\.role-switcher-options \[data-role\]/);
  assert.doesNotMatch(script, /\$\$\('\[data-role\]'\)/);
});

test("each CV has three detailed projects and links to its portfolio", localCvChecks, () => {
  const templates = {
    ai: "LeHoangGiaVi_CV_AI_Engineer.tex",
    ds: "LeHoangGiaVi_CV_Data_Scientist.tex",
    da: "LeHoangGiaVi_CV_Data_Analyst.tex",
    de: "LeHoangGiaVi_CV_Data_Engineer.tex",
    general: "LeHoangGiaVi_CV_Coding_Online_Teacher.tex",
  };

  Object.entries(templates).forEach(([role, file]) => {
    const template = fs.readFileSync(path.join(cvSourceDir, file), "utf8");
    assert.match(template, /\\cvjobentry\{Nano Factory\}\{Mar 2026 -- Sep 2026\}/);
    assert.match(template, /\\cvsection\{EDUCATION\}/);
    assert.doesNotMatch(template, /CERTIFICATION|B1 Equivalent/);
    const projects = [...template.matchAll(/^\\projectentry\{[\s\S]*?^\}/gm)];
    assert.equal(projects.length, 3, file);
    projects.forEach(([project]) => {
      assert.equal((project.match(/^\s+\\cvitem\{\\textbf\{/gm) || []).length, 4, project);
    });
    const suffix = role === "general" ? "" : "?role=" + role;
    assert.ok(template.includes("{https://lehoanggiavi.github.io/portfolio/" + suffix + "}{Portfolio}"));
  });
});

test("every role points to a published CV PDF", () => {
  Object.values(roleProfiles).forEach((profile) => {
    const assetPath = path.join(__dirname, "..", profile.cvHref);
    assert.ok(fs.existsSync(assetPath), `Missing CV asset: ${profile.cvHref}`);
    assert.ok(fs.statSync(assetPath).size > 10_000, `CV asset is unexpectedly small: ${profile.cvHref}`);
  });
});

test("Nile Sales adds a bilingual DA case study and links to its actual repository", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const card = html.match(/<article aria-label="Nile Sales"[\s\S]*?<\/article>/)[0];
  assert.match(card, /href="https:\/\/github\.com\/lehoanggiavi\/Nile_Sale"/);
  assert.match(card, /images\/editorial\/nile-sales-cover\.webp/);
  assert.equal(roleProfiles.da.projectPriorities["nile-sales"], 5);
  assert.match(roleProfiles.da.copy.en.projects.descriptions["nile-sales"], /sales-source rows/);
  assert.match(roleProfiles.da.copy.en.projects.descriptions["nile-sales"], /29\.26%/);
  assert.match(roleProfiles.da.copy.vi.projects.descriptions["nile-sales"], /giới hạn mã đơn\/khách/);
});

test("all referenced local assets exist and background media do not autoplay", () => {
  const root = path.join(__dirname, "..");
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.doesNotMatch(html, /<video\b[^>]*\bautoplay\b/i);
  for (const [, relativePath] of html.matchAll(/(?:src|href)="((?:images|assets)\/[^"]+)"/g)) {
    assert.ok(fs.existsSync(path.join(root, relativePath)), `Missing page asset: ${relativePath}`);
  }
});
