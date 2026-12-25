import { highlightCode } from './syntaxHighlight.mjs';
import { renderIcon } from './icons.mjs';
import { escapeHtml } from '../sync/sourceAdapter.mjs';

export function buildMultiLangExamples(siteUrl) {
  const dailyUrl = `${siteUrl}/api/v1/daily.json`;
  const searchUrl = `${siteUrl}/api/v1/search-index.json`;
  return [
    {
      id: 'curl',
      label: 'cURL',
      lang: 'bash',
      target: 'Terminal / Shell',
      code: `# Fetch today's Verse of the Day\ncurl -s "${dailyUrl}" | jq '.today as $t | .dailyBibleVerses[] | select(.date == $t) | {date, refKey, ref: .displayFa}'`,
      copyCode: `curl -s "${dailyUrl}" | jq '.today as $t | .dailyBibleVerses[] | select(.date == $t) | {date, refKey, ref: .displayFa}'`,
    },
    {
      id: 'js',
      label: 'JavaScript',
      lang: 'js',
      target: 'Web / Node.js (ESM)',
      code: `// Fetch today's Bible verse\nconst res = await fetch('${dailyUrl}');\nconst data = await res.json();\nconst v = data.dailyBibleVerses.find((x) => x.date === data.today) || data.dailyBibleVerses[0];\nconsole.log(v.date, v.displayFa);`,
    },
    {
      id: 'ts',
      label: 'TypeScript',
      lang: 'ts',
      target: 'Web / Deno / Bun',
      code: `interface DailyVerse { date: string; displayFa: string; refKey: string; }\ninterface DailyResponse { today: string; dailyBibleVerses: DailyVerse[]; }\n\nconst res = await fetch('${dailyUrl}');\nconst data: DailyResponse = await res.json();\nconsole.log(data.dailyBibleVerses[0].displayFa);`,
    },
    {
      id: 'py',
      label: 'Python 3',
      lang: 'py',
      target: 'Backend / AI / Scripts',
      code: `import urllib.request, json\n\nwith urllib.request.urlopen('${searchUrl}') as r:\n    data = json.loads(r.read().decode('utf-8'))\nprint(f"Indexed items: {len(data.get('items', []))}")`,
    },
    {
      id: 'swift',
      label: 'Swift (iOS)',
      lang: 'swift',
      target: 'iOS / macOS / visionOS',
      code: `import Foundation\n\nstruct DailyVerse: Decodable { let date: String; let displayFa: String }\nstruct DailyPayload: Decodable { let dailyBibleVerses: [DailyVerse] }\n\nlet url = URL(string: "${dailyUrl}")!\nlet (data, _) = try await URLSession.shared.data(from: url)\nlet decoded = try JSONDecoder().decode(DailyPayload.self, from: data)\nprint(decoded.dailyBibleVerses.first?.displayFa ?? "")`,
    },
    {
      id: 'kotlin',
      label: 'Kotlin (Android)',
      lang: 'kotlin',
      target: 'Android / JVM / KMP',
      code: `import java.net.URL\nimport org.json.JSONObject\n\nfun main() {\n    val raw = URL("${dailyUrl}").readText()\n    val verse = JSONObject(raw).getJSONArray("dailyBibleVerses").getJSONObject(0)\n    println(verse.getString("displayFa"))\n}`,
    },
    {
      id: 'dart',
      label: 'Dart (Flutter)',
      lang: 'dart',
      target: 'iOS / Android / Desktop',
      code: `import 'dart:convert';\nimport 'dart:io';\n\nFuture<void> main() async {\n  final client = HttpClient();\n  final req = await client.getUrl(Uri.parse('${dailyUrl}'));\n  final res = await req.close();\n  final body = await res.transform(utf8.decoder).join();\n  final data = jsonDecode(body) as Map<String, dynamic>;\n  print(data['dailyBibleVerses'][0]['displayFa']);\n}`,
    },
    {
      id: 'rust',
      label: 'Rust',
      lang: 'rust',
      target: 'Desktop / CLI / Backend',
      code: `// Cargo.toml: reqwest = { version = "0.12", features = ["json"] }, serde_json = "1"\nuse serde_json::Value;\n\n#[tokio::main]\nasync fn main() -> Result<(), Box<dyn std::error::Error>> {\n    let data: Value = reqwest::get("${dailyUrl}").await?.json().await?;\n    println!("{}", data["dailyBibleVerses"][0]["displayFa"]);\n    Ok(())\n}`,
    },
    {
      id: 'go',
      label: 'Go',
      lang: 'go',
      target: 'CLI / Backend / Desktop',
      code: `package main\n\nimport ("encoding/json"; "fmt"; "net/http")\n\nfunc main() {\n    resp, _ := http.Get("${dailyUrl}")\n    defer resp.Body.Close()\n    var data map[string]any\n    json.NewDecoder(resp.Body).Decode(&data)\n    fmt.Println(data["today"], data["dailyBibleVerses"])\n}`,
    },
    {
      id: 'csharp',
      label: 'C# (.NET)',
      lang: 'csharp',
      target: 'Windows / MAUI / Desktop',
      code: `using System.Net.Http;\nusing System.Text.Json;\n\nusing var http = new HttpClient();\nvar json = await http.GetStringAsync("${dailyUrl}");\nusing var doc = JsonDocument.Parse(json);\nConsole.WriteLine(doc.RootElement.GetProperty("dailyBibleVerses")[0].GetProperty("displayFa"));`,
    },
    {
      id: 'java',
      label: 'Java',
      lang: 'java',
      target: 'Android / Desktop / Spring',
      code: `import java.net.URI;\nimport java.net.http.*;\n\npublic class Main {\n    public static void main(String[] args) throws Exception {\n        var client = HttpClient.newHttpClient();\n        var req = HttpRequest.newBuilder(URI.create("${dailyUrl}")).build();\n        var res = client.send(req, HttpResponse.BodyHandlers.ofString());\n        System.out.println(res.body());\n    }\n}`,
    },
    {
      id: 'php',
      label: 'PHP',
      lang: 'php',
      target: 'Web / Laravel / WordPress',
      code: `<?php\n$json = file_get_contents("${dailyUrl}");\n$data = json_decode($json, true);\necho $data['dailyBibleVerses'][0]['displayFa'] . PHP_EOL;`,
    },
    {
      id: 'ruby',
      label: 'Ruby',
      lang: 'ruby',
      target: 'Scripts / Rails',
      code: `require 'net/http'\nrequire 'json'\n\ndata = JSON.parse(Net::HTTP.get(URI('${dailyUrl}')))\nputs data.dig('dailyBibleVerses', 0, 'displayFa')`,
    },
    {
      id: 'cpp',
      label: 'C++',
      lang: 'cpp',
      target: 'Desktop / Qt / Native',
      code: `// Using cpr (C++ Requests) & nlohmann/json\n#include <cpr/cpr.h>\n#include <nlohmann/json.hpp>\n#include <iostream>\n\nint main() {\n    auto r = cpr::Get(cpr::Url{"${dailyUrl}"});\n    auto data = nlohmann::json::parse(r.text);\n    std::cout << data["dailyBibleVerses"][0]["displayFa"] << std::endl;\n}`,
    },
  ];
}

export function buildMultiEndpointCurlExamples(siteUrl) {
  return [
    `curl -s "${siteUrl}/api/v1/meta.json" | jq '{version, counts}'`,
    `curl -s "${siteUrl}/api/v1/daily.json" | jq '.today as $t | .dailyBibleVerses[] | select(.date == $t) | {date, refKey, ref: .displayFa}'`,
    `curl -s "${siteUrl}/api/v1/devotionals.json" | jq '.items[:3] | map({title, publishedAt, url})'`,
    `curl -s "${siteUrl}/api/v1/posts.json" | jq '.items[:3] | map({title, publishedAt, url})'`,
    `curl -s "${siteUrl}/api/v1/videos.json" | jq '.items[:3] | map({title, publishedAt, url})'`,
    `curl -s "${siteUrl}/api/v1/search-index.json" | jq '.items | length'`,
    `curl -s "${siteUrl}/api/v1/resources.json" | jq 'keys'`,
    `curl -s "${siteUrl}/api/v1/shortlinks.json" | jq '.items[:3]'`,
    `curl -s "${siteUrl}/api/v1/bible/books.json" | jq '.books[:5] | map({bookCode, nameFa})'`,
  ].join('\n');
}

export function renderMultiLangExplorer({ title, subtitle, copyLabel, copyMsg, copyErr, examples }) {
  const first = examples[0];
  const firstCopy = first.copyCode || first.code;
  return `
    <div class="api-console" data-code-tabs style="margin-bottom:1.5rem;">
      <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0.75rem;">
        <div>
          <strong style="display:block;font-size:1rem;">${title}</strong>
          <span style="font-size:0.82rem;color:var(--text-muted);">${subtitle}</span>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" data-code-copy-target data-copy-shortlink="${escapeHtml(firstCopy)}" data-copy-message="${escapeHtml(copyMsg)}" data-copy-error="${escapeHtml(copyErr)}">${renderIcon('copy', 14)} ${escapeHtml(copyLabel)}</button>
      </div>
      <div class="code-tabs" dir="ltr" role="tablist" aria-label="Programming languages">
        ${examples
          .map(
            (ex, idx) =>
              `<button type="button" dir="ltr" class="code-tab${idx === 0 ? ' is-active' : ''}" role="tab" aria-selected="${idx === 0 ? 'true' : 'false'}" data-code-tab="${escapeHtml(ex.id)}"><bdi dir="ltr">${escapeHtml(ex.label)}</bdi></button>`
          )
          .join('')}
      </div>
      ${examples
        .map(
          (ex, idx) => `
          <div data-code-panel="${escapeHtml(ex.id)}" data-raw-code="${escapeHtml(ex.copyCode || ex.code)}"${idx === 0 ? '' : ' hidden'}>
            <div style="font-size:0.76rem;color:var(--text-muted);margin-bottom:0.35rem;" dir="ltr">${escapeHtml(ex.target)}</div>
            <pre class="api-output-pre" dir="ltr"><code>${highlightCode(ex.code, ex.lang)}</code></pre>
          </div>`
        )
        .join('')}
    </div>
  `;
}
