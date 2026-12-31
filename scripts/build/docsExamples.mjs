import { highlightCode } from './syntaxHighlight.mjs';
import { renderIcon } from './icons.mjs';
import { escapeHtml } from '../sync/sourceAdapter.mjs';

function makeLangExamples({ siteUrl, dailyUrl, searchUrl, devUrl, booksUrl, isFa }) {
  const dailyJq = isFa
    ? `.today as $t | .dailyBibleVerses[] | select(.date == $t) | {date, refKey, ref: .displayFa}`
    : `(.verses[now | strftime("%Y-%m-%d")] // .verses._fallback) | {refKey, ref: .displayLocal}`;
  const dailyJs = isFa
    ? `const v = data.dailyBibleVerses.find((x) => x.date === data.today) || data.dailyBibleVerses[0];\nconsole.log(v.date, v.displayFa);`
    : `console.log(data.verses._fallback.displayLocal);`;
  const dailyPy = isFa
    ? `v = next((x for x in data["dailyBibleVerses"] if x["date"] == data["today"]), data["dailyBibleVerses"][0])\nprint(v["date"], v["displayFa"])`
    : `print(data["verses"]["_fallback"]["displayLocal"])`;
  const dailySwift = isFa
    ? `struct DailyVerse: Decodable { let date: String; let displayFa: String }\nstruct DailyPayload: Decodable { let dailyBibleVerses: [DailyVerse] }\nlet decoded = try JSONDecoder().decode(DailyPayload.self, from: data)\nprint(decoded.dailyBibleVerses.first?.displayFa ?? "")`
    : `struct DailyVerse: Decodable { let refKey: String; let displayLocal: String }\nstruct DailyPayload: Decodable { let verses: [String: DailyVerse] }\nlet decoded = try JSONDecoder().decode(DailyPayload.self, from: data)\nprint(decoded.verses["_fallback"]?.displayLocal ?? "")`;
  const dailyKotlin = isFa
    ? `val verse = JSONObject(raw).getJSONArray("dailyBibleVerses").getJSONObject(0)\n    println(verse.getString("displayFa"))`
    : `val verse = JSONObject(raw).getJSONObject("verses").getJSONObject("_fallback")\n    println(verse.getString("displayLocal"))`;
  const dailyDart = isFa
    ? `print(data['dailyBibleVerses'][0]['displayFa']);`
    : `print(data['verses']['_fallback']['displayLocal']);`;
  const dailyRust = isFa
    ? `println!("{}", data["dailyBibleVerses"][0]["displayFa"]);`
    : `println!("{}", data["verses"]["_fallback"]["displayLocal"]);`;
  const dailyCs = isFa
    ? `Console.WriteLine(doc.RootElement.GetProperty("dailyBibleVerses")[0].GetProperty("displayFa"));`
    : `Console.WriteLine(doc.RootElement.GetProperty("verses").GetProperty("_fallback").GetProperty("displayLocal"));`;
  const dailyPhp = isFa
    ? `echo $data['dailyBibleVerses'][0]['displayFa'] . PHP_EOL;`
    : `echo $data['verses']['_fallback']['displayLocal'] . PHP_EOL;`;
  const dailyRuby = isFa
    ? `puts data.dig('dailyBibleVerses', 0, 'displayFa')`
    : `puts data.dig('verses', '_fallback', 'displayLocal')`;
  const dailyCpp = isFa
    ? `std::cout << data["dailyBibleVerses"][0]["displayFa"] << std::endl;`
    : `std::cout << data["verses"]["_fallback"]["displayLocal"] << std::endl;`;

  const searchJq = isFa ? `.items | length` : `length`;
  const searchJs = isFa
    ? `const data = await res.json();\nconst items = data.items;\nconsole.log(items.slice(0, 3));`
    : `const items = await res.json();\nconsole.log(items.slice(0, 3));`;
  const devJq = isFa ? `.items[:3] | map({title, publishedAt, url})` : `.[:3] | map({title, date, url})`;
  const booksJq = isFa ? `.items[:5] | map({usfm, nameFa})` : `.[:5] | map({usfm, nameLocal})`;

  const buildSet = (epUrl, jqFilter, jsBody, pyBody, swiftBody, ktBody, dartBody, rustBody, csBody, phpBody, rubyBody, cppBody, customCurl, isBinary = false) => [
    { id: 'curl', label: 'cURL', lang: 'bash', target: 'Terminal / Shell', code: customCurl || `curl -s "${epUrl}" | jq '${jqFilter}'`, copyCode: customCurl || `curl -s "${epUrl}" | jq '${jqFilter}'` },
    { id: 'js', label: 'JavaScript', lang: 'js', target: 'Web / Node.js (ESM)', code: `const res = await fetch('${epUrl}');\n${jsBody}` },
    { id: 'ts', label: 'TypeScript', lang: 'ts', target: 'Web / Deno / Bun', code: `const res: Response = await fetch('${epUrl}');\n${jsBody}` },
    { id: 'py', label: 'Python 3', lang: 'py', target: 'Backend / AI / Scripts', code: isBinary ? pyBody : `import urllib.request, json\n\nwith urllib.request.urlopen('${epUrl}') as r:\n    data = json.loads(r.read().decode('utf-8'))\n${pyBody}` },
    { id: 'swift', label: 'Swift', lang: 'swift', target: 'iOS / macOS / visionOS', code: `import Foundation\n\nlet url = URL(string: "${epUrl}")!\nlet (data, _) = try await URLSession.shared.data(from: url)\n${swiftBody}` },
    { id: 'kotlin', label: 'Kotlin', lang: 'kotlin', target: 'Android / JVM / KMP', code: `import java.net.URL\nimport org.json.*\n\nfun main() {\n    val raw = URL("${epUrl}").readText()\n    ${ktBody}\n}` },
    { id: 'dart', label: 'Dart', lang: 'dart', target: 'iOS / Android / Desktop', code: isBinary ? `import 'dart:io';\n\nFuture<void> main() async {\n  final client = HttpClient();\n  final req = await client.getUrl(Uri.parse('${epUrl}'));\n  final res = await req.close();\n  await res.drain();\n  client.close();\n  ${dartBody}\n}` : `import 'dart:convert';\nimport 'dart:io';\n\nFuture<void> main() async {\n  final client = HttpClient();\n  final req = await client.getUrl(Uri.parse('${epUrl}'));\n  final body = await (await req.close()).transform(utf8.decoder).join();\n  client.close();\n  final data = jsonDecode(body);\n  ${dartBody}\n}` },
    { id: 'rust', label: 'Rust', lang: 'rust', target: 'Desktop / CLI / Backend', code: isBinary ? `#[tokio::main]\nasync fn main() -> Result<(), Box<dyn std::error::Error>> {\n    let bytes = reqwest::get("${epUrl}").await?.bytes().await?;\n    ${rustBody}\n    Ok(())\n}` : `use serde_json::Value;\n\n#[tokio::main]\nasync fn main() -> Result<(), Box<dyn std::error::Error>> {\n    let data: Value = reqwest::get("${epUrl}").await?.json().await?;\n    ${rustBody}\n    Ok(())\n}` },
    { id: 'go', label: 'Go', lang: 'go', target: 'CLI / Backend / Desktop', code: isBinary ? `package main\n\nimport ("fmt"; "net/http")\n\nfunc main() {\n    resp, _ := http.Get("${epUrl}")\n    defer resp.Body.Close()\n    fmt.Println("Status:", resp.StatusCode)\n}` : `package main\n\nimport ("encoding/json"; "fmt"; "net/http")\n\nfunc main() {\n    resp, _ := http.Get("${epUrl}")\n    defer resp.Body.Close()\n    var data any\n    json.NewDecoder(resp.Body).Decode(&data)\n    fmt.Println(data)\n}` },
    { id: 'csharp', label: 'C#', lang: 'csharp', target: 'Windows / MAUI / Desktop', code: isBinary ? `using System.Net.Http;\n\nusing var http = new HttpClient();\nvar bytes = await http.GetByteArrayAsync("${epUrl}");\n${csBody}` : `using System.Net.Http;\nusing System.Text.Json;\n\nusing var http = new HttpClient();\nvar json = await http.GetStringAsync("${epUrl}");\nusing var doc = JsonDocument.Parse(json);\n${csBody}` },
    { id: 'java', label: 'Java', lang: 'java', target: 'Android / Desktop / Spring', code: `import java.net.URI;\nimport java.net.http.*;\n\npublic class Main {\n    public static void main(String[] args) throws Exception {\n        var client = HttpClient.newHttpClient();\n        var req = HttpRequest.newBuilder(URI.create("${epUrl}")).build();\n        System.out.println(client.send(req, HttpResponse.BodyHandlers.ofString()).body());\n    }\n}` },
    { id: 'php', label: 'PHP', lang: 'php', target: 'Web / Laravel / WordPress', code: isBinary ? `<?php\n${phpBody}` : `<?php\n$data = json_decode(file_get_contents("${epUrl}"), true);\n${phpBody}` },
    { id: 'ruby', label: 'Ruby', lang: 'ruby', target: 'Scripts / Rails', code: isBinary ? `require 'net/http'\n\n${rubyBody}` : `require 'net/http'\nrequire 'json'\n\ndata = JSON.parse(Net::HTTP.get(URI('${epUrl}')))\n${rubyBody}` },
    { id: 'cpp', label: 'C++', lang: 'cpp', target: 'Desktop / Qt / Native', code: isBinary ? `#include <cpr/cpr.h>\n#include <iostream>\n\nint main() {\n    auto res = cpr::Get(cpr::Url{"${epUrl}"});\n    ${cppBody}\n}` : `#include <cpr/cpr.h>\n#include <nlohmann/json.hpp>\n#include <iostream>\n\nint main() {\n    auto data = nlohmann::json::parse(cpr::Get(cpr::Url{"${epUrl}"}).text);\n    ${cppBody}\n}` },
  ];

  const shortUrl = `${siteUrl}/api/v1/shortlinks.json`;
  const resUrl = `${siteUrl}/api/v1/resources.json`;
  const qrLibUrl = `https://api.qrserver.com/v1/create-qr-code/?size=512x512&qzone=2&color=0b1324&bgcolor=ffffff&data=${encodeURIComponent(siteUrl + '/s/LVbVm/')}`;

  const cases = [
    {
      caseId: 'daily',
      caseLabel: isFa ? '۱. آیه روز (daily.json)' : '1. Daily Verse (daily.json)',
      examples: buildSet(dailyUrl, dailyJq, `const data = await res.json();\n${dailyJs}`, dailyPy, dailySwift, dailyKotlin, dailyDart, dailyRust, dailyCs, dailyPhp, dailyRuby, dailyCpp),
    },
    {
      caseId: 'search',
      caseLabel: isFa ? '۲. جستجو (search-index.json · بازه تاریخ و Limit)' : '2. Search Index (search-index.json · Date Range & Limit)',
      examples: buildSet(
        searchUrl,
        `[(.items // .)[] | select(.date >= "2026-01-01" and .date <= "2026-12-31")][0:10] | map({title, date, type})`,
        `const raw = await res.json();\nconst items = Array.isArray(raw) ? raw : raw.items;\nconst filtered = items.filter((x) => x.date >= '2026-01-01' && x.date <= '2026-12-31');\nconsole.log(filtered.slice(0, 10));`,
        `items = data if isinstance(data, list) else data.get("items", [])\nfiltered = [x for x in items if "2026-01-01" <= x.get("date", "") <= "2026-12-31"]\nprint(f"Matches: {len(filtered[:10])} / {len(filtered)}")`,
        `let obj = try? JSONSerialization.jsonObject(with: data)\nlet arr = (obj as? [[String: Any]]) ?? ((obj as? [String: Any])?["items"] as? [[String: Any]]) ?? []\nlet filtered = arr.filter { ($0["date"] as? String ?? "") >= "2026-01-01" && ($0["date"] as? String ?? "") <= "2026-12-31" }\nprint(Array(filtered.prefix(10)))`,
        `val arr = if (raw.trimStart().startsWith("[")) JSONArray(raw) else JSONObject(raw).getJSONArray("items")\n    val filtered = (0 until arr.length()).map { arr.getJSONObject(it) }.filter { it.optString("date") in "2026-01-01".."2026-12-31" }\n    println(filtered.take(10))`,
        `final list = (data is List ? data : data['items']) as List;\n  final filtered = list.where((x) => x['date'].compareTo('2026-01-01') >= 0 && x['date'].compareTo('2026-12-31') <= 0).take(10).toList();\n  print(filtered.length);`,
        `let list = data["items"].as_array().or_else(|| data.as_array()).unwrap();\n    let filtered: Vec<&Value> = list.iter().filter(|x| { let d = x["date"].as_str().unwrap_or(""); d >= "2026-01-01" && d <= "2026-12-31" }).take(10).collect();\n    println!("Matches: {}", filtered.len());`,
        `var arr = doc.RootElement.ValueKind == JsonValueKind.Array ? doc.RootElement : doc.RootElement.GetProperty("items");\nvar filtered = arr.EnumerateArray().Where(x => string.Compare(x.GetProperty("date").GetString(), "2026-01-01") >= 0 && string.Compare(x.GetProperty("date").GetString(), "2026-12-31") <= 0).Take(10);\nConsole.WriteLine(filtered.Count());`,
        `$list = $data['items'] ?? $data;\n$filtered = array_filter($list, fn($x) => ($x['date'] ?? '') >= '2026-01-01' && ($x['date'] ?? '') <= '2026-12-31');\nprint_r(array_slice($filtered, 0, 10));`,
        `list = data.is_a?(Array) ? data : data['items']\nfiltered = list.select { |x| x['date'].to_s.between?('2026-01-01', '2026-12-31') }.first(10)\nputs filtered.size`,
        `auto& list = data.is_array() ? data : data["items"];\n    int count = 0; for (auto& x : list) { std::string d = x.value("date", ""); if (d >= "2026-01-01" && d <= "2026-12-31" && count < 10) count++; }\n    std::cout << count << std::endl;`
      ),
    },
    {
      caseId: 'devotionals',
      caseLabel: isFa ? '۳. تعالیم روزانه (devotionals.json)' : '3. Devotionals (devotionals.json)',
      examples: buildSet(
        devUrl,
        devJq,
        searchJs,
        `items = data if isinstance(data, list) else data.get("items", [])\nprint(items[0]["title"])`,
        `print(String(data: data, encoding: .utf8)?.prefix(200) ?? "")`,
        `println(raw.take(200))`,
        `print((data is List ? data : data['items'])[0]['title']);`,
        `println!("{}", data);`,
        `Console.WriteLine(doc.RootElement);`,
        `print_r(($data['items'] ?? $data)[0]);`,
        `puts (data.is_a?(Array) ? data : data['items']).first['title']`,
        `std::cout << data.dump(2).substr(0, 200) << std::endl;`
      ),
    },
    {
      caseId: 'books',
      caseLabel: isFa ? '۴. کتاب‌های مقدس (bible/books.json)' : '4. Bible Books (bible/books.json)',
      examples: buildSet(
        booksUrl,
        booksJq,
        searchJs,
        `books = data if isinstance(data, list) else data.get("items", [])\nprint(f"Books: {len(books)}")`,
        `print(String(data: data, encoding: .utf8)?.prefix(200) ?? "")`,
        `println(raw.take(200))`,
        `print((data is List ? data : data['items']).length);`,
        `println!("{}", data);`,
        `Console.WriteLine(doc.RootElement);`,
        `echo count($data['items'] ?? $data) . PHP_EOL;`,
        `puts (data.is_a?(Array) ? data : data['items']).size`,
        `std::cout << data.dump(2).substr(0, 200) << std::endl;`
      ),
    },
    {
      caseId: 'shortlinks',
      caseLabel: isFa ? '۵. لینک‌های کوتاه (shortlinks.json)' : '5. ShortLinks (shortlinks.json)',
      examples: buildSet(
        shortUrl,
        `.items[:3] | map({code, shortUrl, targetUrl})`,
        `const { items } = await res.json();\nconsole.log(items.slice(0, 3));`,
        `print(data["items"][0]["shortUrl"], "->", data["items"][0]["targetUrl"])`,
        `print(String(data: data, encoding: .utf8)?.prefix(200) ?? "")`,
        `println(raw.take(200))`,
        `print(data['items'][0]['shortUrl']);`,
        `println!("{}", data["items"][0]["shortUrl"]);`,
        `Console.WriteLine(doc.RootElement.GetProperty("items")[0].GetProperty("shortUrl"));`,
        `echo $data['items'][0]['shortUrl'] . PHP_EOL;`,
        `puts data['items'][0]['shortUrl']`,
        `std::cout << data["items"][0]["shortUrl"] << std::endl;`
      ),
    },
    {
      caseId: 'resources',
      caseLabel: isFa ? '۶. منابع و کتاب‌ها (resources.json)' : '6. Resources (resources.json)',
      examples: buildSet(
        resUrl,
        `keys`,
        `const data = await res.json();\nconsole.log(Object.keys(data));`,
        `print(list(data.keys()))`,
        `print(String(data: data, encoding: .utf8)?.prefix(200) ?? "")`,
        `println(raw.take(200))`,
        `print((data as Map).keys.toList());`,
        `println!("{}", data);`,
        `Console.WriteLine(doc.RootElement);`,
        `print_r(array_keys($data));`,
        `puts data.keys.inspect`,
        `std::cout << data.dump(2).substr(0, 200) << std::endl;`
      ),
    },
    {
      caseId: 'qr',
      caseLabel: isFa ? '۷. کد QR برای لینک کوتاه (QR PNG)' : '7. QR Code for ShortLink',
      examples: buildSet(
        qrLibUrl,
        ``,
        `const blob = await res.blob();\nconsole.log('QR PNG bytes:', blob.size);`,
        `import urllib.request\nurllib.request.urlretrieve("${qrLibUrl}", "qr.png")`,
        `print("QR bytes:", data.count)`,
        `println("QR URL: ${qrLibUrl}")`,
        `print('QR status: ${'$'}{res.statusCode}');`,
        `println!("QR bytes: {}", bytes.len());`,
        `Console.WriteLine($"QR bytes: {bytes.Length}");`,
        `file_put_contents('qr.png', file_get_contents("${qrLibUrl}"));`,
        `bytes = Net::HTTP.get(URI('${qrLibUrl}')).bytesize\nputs "QR bytes: #{bytes}"`,
        `std::cout << "QR bytes: " << res.text.size() << std::endl;`,
        `curl -s "${qrLibUrl}" -o qr.png`,
        true
      ),
    },
    {
      caseId: 'share',
      caseLabel: isFa ? '۸. اشتراک‌گذاری (Share & Social)' : '8. Share & Social Links',
      examples: buildSet(
        shortUrl,
        `.items[0] | {shortUrl, telegram: ("https://t.me/share/url?url=" + (.shortUrl | @uri)), whatsapp: ("https://wa.me/?text=" + (.shortUrl | @uri)), facebook: ("https://www.facebook.com/sharer/sharer.php?u=" + (.shortUrl | @uri)), linkedin: ("https://www.linkedin.com/sharing/share-offsite/?url=" + (.shortUrl | @uri)), x: ("https://twitter.com/intent/tweet?url=" + (.shortUrl | @uri)), email: ("mailto:?body=" + (.shortUrl | @uri)), qr: ("https://api.qrserver.com/v1/create-qr-code/?size=512x512&qzone=2&color=0b1324&bgcolor=ffffff&data=" + (.shortUrl | @uri))}`,
        `const { items } = await res.json();\nconst u = encodeURIComponent(items[0].shortUrl);\nconsole.log({\n  telegram: 'https://t.me/share/url?url=' + u,\n  whatsapp: 'https://wa.me/?text=' + u,\n  facebook: 'https://www.facebook.com/sharer/sharer.php?u=' + u,\n  linkedin: 'https://www.linkedin.com/sharing/share-offsite/?url=' + u,\n  x: 'https://twitter.com/intent/tweet?url=' + u,\n  email: 'mailto:?body=' + u,\n  qr: 'https://api.qrserver.com/v1/create-qr-code/?size=512x512&qzone=2&color=0b1324&bgcolor=ffffff&data=' + u,\n});`,
        `import urllib.parse\nu = urllib.parse.quote(data["items"][0]["shortUrl"], safe="")\nprint({\n    "telegram": "https://t.me/share/url?url=" + u,\n    "whatsapp": "https://wa.me/?text=" + u,\n    "facebook": "https://www.facebook.com/sharer/sharer.php?u=" + u,\n    "linkedin": "https://www.linkedin.com/sharing/share-offsite/?url=" + u,\n    "x": "https://twitter.com/intent/tweet?url=" + u,\n    "email": "mailto:?body=" + u,\n    "qr": "https://api.qrserver.com/v1/create-qr-code/?size=512x512&qzone=2&color=0b1324&bgcolor=ffffff&data=" + u,\n})`,
        `let shareUrl = "${siteUrl}/s/LVbVm/"\nprint("Telegram: https://t.me/share/url?url=\\(shareUrl)")\nprint("WhatsApp: https://wa.me/?text=\\(shareUrl)")\nprint("Facebook: https://www.facebook.com/sharer/sharer.php?u=\\(shareUrl)")\nprint("LinkedIn: https://www.linkedin.com/sharing/share-offsite/?url=\\(shareUrl)")\nprint("X: https://twitter.com/intent/tweet?url=\\(shareUrl)")`,
        `val shareUrl = "${siteUrl}/s/LVbVm/"\n    println("Telegram: https://t.me/share/url?url=$shareUrl")\n    println("WhatsApp: https://wa.me/?text=$shareUrl")\n    println("Facebook: https://www.facebook.com/sharer/sharer.php?u=$shareUrl")\n    println("LinkedIn: https://www.linkedin.com/sharing/share-offsite/?url=$shareUrl")\n    println("X: https://twitter.com/intent/tweet?url=$shareUrl")`,
        `final u = Uri.encodeComponent('${siteUrl}/s/LVbVm/');\n  print({'telegram': 'https://t.me/share/url?url=$u', 'whatsapp': 'https://wa.me/?text=$u', 'facebook': 'https://www.facebook.com/sharer/sharer.php?u=$u', 'linkedin': 'https://www.linkedin.com/sharing/share-offsite/?url=$u', 'x': 'https://twitter.com/intent/tweet?url=$u', 'email': 'mailto:?body=$u'});`,
        `println!("Telegram: https://t.me/share/url?url={0}\\nWhatsApp: https://wa.me/?text={0}\\nFacebook: https://www.facebook.com/sharer/sharer.php?u={0}\\nLinkedIn: https://www.linkedin.com/sharing/share-offsite/?url={0}\\nX: https://twitter.com/intent/tweet?url={0}", "${siteUrl}/s/LVbVm/");`,
        `var u = Uri.EscapeDataString("${siteUrl}/s/LVbVm/");\nConsole.WriteLine($"Telegram: https://t.me/share/url?url={u}\\nWhatsApp: https://wa.me/?text={u}\\nFacebook: https://www.facebook.com/sharer/sharer.php?u={u}\\nLinkedIn: https://www.linkedin.com/sharing/share-offsite/?url={u}\\nX: https://twitter.com/intent/tweet?url={u}");`,
        `$u = urlencode($data['items'][0]['shortUrl']);\nprint_r([\n  'telegram' => "https://t.me/share/url?url=$u",\n  'whatsapp' => "https://wa.me/?text=$u",\n  'facebook' => "https://www.facebook.com/sharer/sharer.php?u=$u",\n  'linkedin' => "https://www.linkedin.com/sharing/share-offsite/?url=$u",\n  'x' => "https://twitter.com/intent/tweet?url=$u",\n  'email' => "mailto:?body=$u",\n  'qr' => "https://api.qrserver.com/v1/create-qr-code/?size=512x512&qzone=2&color=0b1324&bgcolor=ffffff&data=$u",\n]);`,
        `require 'erb'\nu = ERB::Util.url_encode(data['items'][0]['shortUrl'])\nputs({ telegram: "https://t.me/share/url?url=#{u}", whatsapp: "https://wa.me/?text=#{u}", facebook: "https://www.facebook.com/sharer/sharer.php?u=#{u}", linkedin: "https://www.linkedin.com/sharing/share-offsite/?url=#{u}", x: "https://twitter.com/intent/tweet?url=#{u}", email: "mailto:?body=#{u}" })`,
        `std::string u = "${siteUrl}/s/LVbVm/";\n    std::cout << "Telegram: https://t.me/share/url?url=" << u << "\\nWhatsApp: https://wa.me/?text=" << u << "\\nFacebook: https://www.facebook.com/sharer/sharer.php?u=" << u << "\\nLinkedIn: https://www.linkedin.com/sharing/share-offsite/?url=" << u << "\\nX: https://twitter.com/intent/tweet?url=" << u << std::endl;`
      ),
    },
    {
      caseId: 'batch',
      caseLabel: isFa ? '۹. دریافت چند آیتم و چند Endpoint همزمان' : '9. Multiple Items & Batch Requests',
      examples: buildSet(
        shortUrl,
        ``,
        `const base = '${siteUrl}/api/v1';\nconst [meta, daily, links] = await Promise.all([\n  fetch(\`\${base}/meta.json\`).then((r) => r.json()),\n  fetch(\`\${base}/daily.json\`).then((r) => r.json()),\n  fetch(\`\${base}/shortlinks.json\`).then((r) => r.json()),\n]);\nconsole.log({ counts: meta.counts, today: daily.dailyBibleVerses[0].displayFa, items: links.items.slice(0, 5) });`,
        `from concurrent.futures import ThreadPoolExecutor\nbase = '${siteUrl}/api/v1'\nurls = [f'{base}/meta.json', f'{base}/daily.json', f'{base}/shortlinks.json']\ndef load(u):\n    with urllib.request.urlopen(u) as resp:\n        return json.loads(resp.read().decode('utf-8'))\nwith ThreadPoolExecutor(max_workers=3) as pool:\n    meta, daily, links = list(pool.map(load, urls))\nprint(meta['counts'], daily['dailyBibleVerses'][0]['displayFa'], len(links['items'][:5]))`,
        `print(String(data: data, encoding: .utf8)?.prefix(300) ?? "")`,
        `println(JSONObject(raw).getJSONArray("items").length())`,
        `print((data['items'] as List).take(5).toList());`,
        `println!("{:?}", &data["items"].as_array().unwrap().iter().take(5).collect::<Vec<_>>());`,
        `foreach (var item in doc.RootElement.GetProperty("items").EnumerateArray().Take(5)) Console.WriteLine(item.GetProperty("shortUrl"));`,
        `print_r(array_slice($data['items'], 0, 5));`,
        `puts data['items'].first(5).map { |i| i['shortUrl'] }`,
        `for (int i = 0; i < std::min<size_t>(5, data["items"].size()); ++i) std::cout << data["items"][i]["shortUrl"] << std::endl;`,
        `curl -s "${siteUrl}/api/v1/meta.json" "${siteUrl}/api/v1/daily.json" "${siteUrl}/api/v1/shortlinks.json" | jq -s '{counts: .[0].counts, today: .[1].dailyBibleVerses[0].displayFa, items: (.[2].items[:5] | map({code, shortUrl}))}'`
      ),
    },
  ];

  const CASE_COMMENTS = {
    daily: "Fetch today's Verse of the Day",
    search: 'Fetch the unified search index',
    devotionals: 'Fetch latest devotionals',
    books: 'List all 66 Bible books',
    shortlinks: 'Fetch ShortLinks and target URLs',
    resources: 'List official resources',
    qr: 'Download QR code PNG for a ShortLink',
    share: 'Build share links for all social channels',
    batch: 'Fetch multiple endpoints and slices in parallel',
  };

  return cases.map((c) => {
    const note = CASE_COMMENTS[c.caseId];
    if (!note) return c;
    return {
      ...c,
      examples: c.examples.map((ex) => {
        if (ex.id === 'curl') {
          return { ...ex, copyCode: ex.copyCode || ex.code, code: `# ${note}\n${ex.code}` };
        }
        if (ex.id === 'py' || ex.id === 'ruby') {
          return { ...ex, code: `# ${note}\n${ex.code}` };
        }
        if (ex.id === 'php') {
          return { ...ex, code: ex.code.replace(/^<\?php\n/, `<?php\n// ${note}\n`) };
        }
        return { ...ex, code: `// ${note}\n${ex.code}` };
      }),
    };
  });
}

export function buildMultiLangExamples(siteUrl) {
  const isFa = siteUrl.includes('joycemeyer-fa');
  return makeLangExamples({
    siteUrl,
    dailyUrl: `${siteUrl}/api/v1/daily.json`,
    searchUrl: `${siteUrl}/api/v1/search-index.json`,
    devUrl: `${siteUrl}/api/v1/devotionals.json`,
    booksUrl: `${siteUrl}/api/v1/bible/books.json`,
    isFa,
  });
}

export function buildMultiEndpointCurlExamples(siteUrl) {
  return [
    `# Test all public v1 JSON endpoints with curl and jq`,
    `curl -s "${siteUrl}/api/v1/meta.json" | jq '{version, counts}'`,
    `curl -s "${siteUrl}/api/v1/daily.json" | jq '.today as $t | .dailyBibleVerses[] | select(.date == $t) | {date, refKey, ref: .displayFa}'`,
    `curl -s "${siteUrl}/api/v1/devotionals.json" | jq '.items[:3] | map({title, publishedAt, url})'`,
    `curl -s "${siteUrl}/api/v1/posts.json" | jq '.items[:3] | map({title, publishedAt, url})'`,
    `curl -s "${siteUrl}/api/v1/videos.json" | jq '.items[:3] | map({title, publishedAt, url})'`,
    `curl -s "${siteUrl}/api/v1/search-index.json" | jq '.items | length'`,
    `curl -s "${siteUrl}/api/v1/resources.json" | jq 'keys'`,
    `curl -s "${siteUrl}/api/v1/shortlinks.json" | jq '.items[:3]'`,
    `curl -s "${siteUrl}/api/v1/bible/books.json" | jq '.items[:5] | map({usfm, nameFa})'`,
  ].join('\n');
}

export function renderMultiLangExplorer({ title, subtitle, copyLabel, copyMsg, copyErr, examples }) {
  const cases = Array.isArray(examples) && examples[0]?.caseId ? examples : [{ caseId: 'default', caseLabel: 'API', examples }];
  const firstCase = cases[0];
  const firstEx = firstCase.examples[0];
  const firstCopy = firstEx.copyCode || firstEx.code;

  return `
    <div class="api-console" data-code-tabs data-active-case="${escapeHtml(firstCase.caseId)}" data-active-lang="${escapeHtml(firstEx.id)}" style="margin-bottom:1.5rem;">
      <div>
        <strong style="display:block;font-size:1rem;">${escapeHtml(title)}</strong>
        <span style="font-size:0.82rem;color:var(--text-muted);">${escapeHtml(subtitle)}</span>
      </div>
      ${cases.length > 1 ? `<div class="filter-bar" style="margin:0;padding:0.55rem 0.75rem;"><div class="select-icon-wrap" style="flex:1;min-width:220px;">${renderIcon('braces', 15)}<select data-code-case aria-label="API Example">${cases.map((c) => `<option value="${escapeHtml(c.caseId)}">${escapeHtml(c.caseLabel)}</option>`).join('')}</select></div></div>` : ''}
      <div class="code-tabs" dir="ltr" role="tablist" aria-label="Programming languages">
        ${firstCase.examples
          .map(
            (ex, idx) =>
              `<button type="button" dir="ltr" class="code-tab${idx === 0 ? ' is-active' : ''}" role="tab" aria-selected="${idx === 0 ? 'true' : 'false'}" aria-label="${escapeHtml(ex.label)}" title="${escapeHtml(ex.label)}" data-code-tab="${escapeHtml(ex.id)}">${renderIcon(`lang-${ex.id}`, 20, 'code-tab-icon')}<span class="sr-only"><bdi dir="ltr">${escapeHtml(ex.label)}</bdi></span></button>`
          )
          .join('')}
      </div>
      <div class="code-block-wrap code-block-wrap--with-target" dir="ltr">
        <button type="button" class="code-copy-btn" data-code-copy-target data-copy-shortlink="${escapeHtml(firstCopy)}" data-copy-message="${escapeHtml(copyMsg)}" data-copy-error="${escapeHtml(copyErr)}" aria-label="${escapeHtml(copyLabel)}" title="${escapeHtml(copyLabel)}">${renderIcon('copy', 15)}</button>
        ${cases
          .map((c, cIdx) =>
            c.examples
              .map(
                (ex, lIdx) => `
              <div data-code-panel="${escapeHtml(c.caseId)}:${escapeHtml(ex.id)}" data-raw-code="${escapeHtml(ex.copyCode || ex.code)}"${cIdx === 0 && lIdx === 0 ? '' : ' hidden'}>
                <div class="code-panel-meta" dir="ltr"><span class="badge"><bdi dir="ltr">${escapeHtml(ex.label)}</bdi></span><span>${escapeHtml(ex.target)}</span></div>
                <pre class="api-output-pre" dir="ltr"><code>${highlightCode(ex.code, ex.lang)}</code></pre>
              </div>`
              )
              .join('')
          )
          .join('')}
      </div>
    </div>
  `;
}
