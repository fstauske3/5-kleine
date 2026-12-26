# Prüft Aufbau und Vollständigkeit aller Aufgaben. Ob die Mathematik stimmt, prüft das Skript nicht.
$ErrorActionPreference = 'Stop'
$ordner = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\docs\aufgaben'))
$fehler = New-Object Collections.ArrayList
$script:anzahl = 0
function Read-Json($p) { [IO.File]::ReadAllText($p, [Text.Encoding]::UTF8) | ConvertFrom-Json }
$befehle = 'frac','sqrt','int','sum','lim','text','cdot','to','infty','pi','approx','le','ge','ne','pm','circ','times','vec','vektor','matrix','binom','overline','cap','cup','sigma','mu','Omega','ldots','sim','alpha','beta','gamma','sin','cos','tan','ln'

$index = Read-Json (Join-Path $ordner 'index.json')
$auftraege = New-Object Collections.ArrayList
$bausteinIds = @($index.bausteine.PSObject.Properties | ForEach-Object { $_.Value | ForEach-Object { $_.id } })
foreach ($jahr in $index.bausteine.PSObject.Properties) {
  foreach ($b in $jahr.Value) {
    [void]$auftraege.Add(@{ ort = "skript/$($b.id)"; soll = $b.anzahl })
    if (-not $b.titel -or (-not $b.seiten -and $b.id -notmatch "^b[ags]\d$")) { [void]$fehler.Add("skript/$($b.id): Titel oder Seiten fehlen") }
    foreach ($s in $b.seiten) { if (-not (Test-Path (Join-Path $ordner "..\skript\$s.jpg"))) { [void]$fehler.Add("skript/$($b.id): Bild $s fehlt") } }
  }
}
# Extra-Aufgaben, die es nur in den 5 Kleinen gibt
foreach ($b in $index.kleine) { if ($bausteinIds -notcontains $b) { [void]$fehler.Add("kleine/${b}: Baustein gibt es nicht") }; [void]$auftraege.Add(@{ ort = "kleine/$b"; soll = 0 }) }
foreach ($kurs in $index.kurse.PSObject.Properties) {
  foreach ($doppelt in ($kurs.Value.tage | Group-Object datum | Where-Object Count -gt 1)) { [void]$fehler.Add("$($kurs.Name): $($doppelt.Name) steht doppelt im Index") }
  foreach ($tag in $kurs.Value.tage) {
    $ort = "$($kurs.Name)/$($tag.datum)"
    if ($tag.datum -notmatch '^\d{4}-\d\d-\d\d$' -or -not $tag.titel) { [void]$fehler.Add("${ort}: Datum oder Titel fehlt") }
    [void]$auftraege.Add(@{ ort = $ort; soll = $(if ($tag.datum -ge "2026-12-28") { 2 } else { 5 }) })
  }
}
foreach ($auftrag in $auftraege) {
  & {
    $ort = $auftrag.ort
    $datei = Join-Path $ordner "$ort.json"
    if (-not (Test-Path $datei)) { [void]$fehler.Add("${ort}: Datei fehlt"); return }
    try { $liste = @((Read-Json $datei).aufgaben) } catch { [void]$fehler.Add("${ort}: kein gültiges JSON"); return }
    if ($auftrag.soll -and $liste.Count -ne $auftrag.soll) { [void]$fehler.Add("${ort}: $($liste.Count) statt $($auftrag.soll) Aufgaben") }
    for ($i = 0; $i -lt $liste.Count; $i++) {
      $a = $liste[$i]; $script:anzahl++; $hier = "$ort Aufgabe $($i + 1)"
      if (-not $a.frage -or -not $a.erklaerung) { [void]$fehler.Add("${hier}: Frage oder Erklärung fehlt") }
      if ($a.skript -and $bausteinIds -notcontains $a.skript) { [void]$fehler.Add("${hier}: Baustein '$($a.skript)' gibt es nicht") }
      switch ($a.typ) {
        'wahl' {
          $o = @($a.optionen)
          if ($o.Count -lt 2 -or $null -eq $a.richtig -or $a.richtig -lt 0 -or $a.richtig -ge $o.Count) { [void]$fehler.Add("${hier}: Optionen oder richtig ungültig") }
          if (@($o | Select-Object -Unique).Count -ne $o.Count) { [void]$fehler.Add("${hier}: doppelte Option") }
        }
        'zahl' { if ($a.antwort -isnot [ValueType]) { [void]$fehler.Add("${hier}: antwort ist keine Zahl") } }
        'reihenfolge' { if (@($a.schritte).Count -lt 3) { [void]$fehler.Add("${hier}: zu wenige Schritte") } }
        'paare' {
          if (@($a.paare).Count -lt 3) { [void]$fehler.Add("${hier}: zu wenige Paare") }
          foreach ($p in $a.paare) { if (@($p).Count -ne 2) { [void]$fehler.Add("${hier}: Paar unvollständig") } }
          foreach ($s in 0, 1) { $w = @($a.paare | ForEach-Object { $_[$s] }); if (@($w | Select-Object -Unique).Count -ne $w.Count) { [void]$fehler.Add("${hier}: Paare nicht eindeutig") } }
        }
        'bild' {
          $b = @($a.bilder)
          if ($b.Count -lt 2 -or $null -eq $a.richtig -or $a.richtig -lt 0 -or $a.richtig -ge $b.Count) { [void]$fehler.Add("${hier}: Bilder oder richtig ungültig") }
          if (@($b | ForEach-Object { $_ | ConvertTo-Json -Depth 9 -Compress } | Select-Object -Unique).Count -ne $b.Count) { [void]$fehler.Add("${hier}: doppeltes Bild") }
        }
        'tippen' {
          if (-not $a.plot -or @($a.ziel).Count -ne 2 -or $a.ziel[0] -isnot [ValueType]) { [void]$fehler.Add("${hier}: Graph oder ziel [x, y] fehlt") }
          elseif ($a.plot.saeulen) { if ($a.ziel[0] -lt [int]$a.plot.ab -or $a.ziel[0] -ge [int]$a.plot.ab + @($a.plot.saeulen).Count) { [void]$fehler.Add("${hier}: Säule nicht im Histogramm") } }
          elseif ($a.ziel[0] -le $a.plot.x[0] -or $a.ziel[0] -ge $a.plot.x[1] -or ($null -ne $a.ziel[1] -and ($a.ziel[1] -le $a.plot.y[0] -or $a.ziel[1] -ge $a.plot.y[1]))) { [void]$fehler.Add("${hier}: Ziel außerhalb des Graphen") }
        }
        'fehler' { # Finde den Fehler: genau eine falsche Zeile in Sockis Rechnung
          $z = @($a.rechnung)
          if ($z.Count -lt 3 -or $z.Count -gt 7 -or $null -eq $a.richtig -or $a.richtig -lt 0 -or $a.richtig -ge $z.Count) { [void]$fehler.Add("${hier}: Rechnung oder richtig ungültig") }
          if (@($z | Select-Object -Unique).Count -ne $z.Count) { [void]$fehler.Add("${hier}: doppelte Zeile in der Rechnung") }
          for ($q = 0; $q -lt $z.Count; $q++) { if ($z[$q] -match '^<' -and ($q -eq 0 -or $z[$q] -notmatch '^<[^>]*> \$[^$]*=' -or $z[$q - 1] -notmatch '=')) { [void]$fehler.Add("${hier}: Umformung '$($z[$q])' passt nicht") } }
        }
        default { [void]$fehler.Add("${hier}: unbekannter Typ '$($a.typ)'") }
      }
      # Rückmeldungen gehören zu falschen Antworten: rueck je Option oder Zeile, fallen je falscher Zahl
      if ($a.rueck) {
        $n = @(if ($a.typ -eq 'bild') { $a.bilder } elseif ($a.typ -eq 'fehler') { $a.rechnung } else { $a.optionen }).Count
        if ($a.typ -notin 'wahl', 'bild', 'fehler' -or @($a.rueck).Count -gt $n -or @($a.rueck)[$a.richtig]) { [void]$fehler.Add("${hier}: Rückmeldungen passen nicht zu den Antworten") }
      }
      foreach ($w in @($a.fallen | Where-Object { $_ })) { if ($a.typ -ne 'zahl' -or -not $w[1] -or [math]::Abs($w[0] - $a.antwort) -le $(if ($null -ne $a.toleranz) { $a.toleranz } else { 0.005 })) { [void]$fehler.Add("${hier}: Rückmeldung zu $($w[0]) passt nicht") } }
      # Regler sind nur eine Hilfe bei Auswahlaufgaben mit Graph
      foreach ($r in @($a.regler | Where-Object { $_ })) {
        if ($a.typ -ne 'wahl' -or -not $a.plot -or -not $r.name -or $r.schritt -le 0 -or $r.start -lt $r.von -or $r.start -gt $r.bis) { [void]$fehler.Add("${hier}: Regler '$($r.name)' ungültig") }
      }
      # Lösungsweg: [[Heftzeile, Erklärung], ...], bei Reihenfolge eine Erklärung je Schritt oder eine für alle
      if ($a.typ -ne 'paare') {
        $w = @($a.weg | Where-Object { $_ })
        if (-not $w.Count -or -not @($w | Where-Object { $_[1] }).Count) { [void]$fehler.Add("${hier}: Lösungsweg fehlt") }
        elseif ($a.typ -eq 'reihenfolge' -and $w.Count -gt 1 -and $w.Count -ne @($a.schritte).Count) { [void]$fehler.Add("${hier}: Lösungsweg passt nicht zu den Schritten") }
      }
      # Umformung: "<Rechenbefehl> $Gleichung$", davor muss eine Gleichung stehen
      $davor = ''
      foreach ($s in @($a.weg | Where-Object { $_ })) {
        if ($s[0] -match '^<' -and ($s[0] -notmatch '^<[^>]*> \$[^$]*=' -or $davor -notmatch '=')) { [void]$fehler.Add("${hier}: Umformung '$($s[0])' passt nicht") }
        if (@($s).Count -gt 2 -and $s[2] -isnot [pscustomobject]) { [void]$fehler.Add("${hier}: Bild im Lösungsweg ungültig") }
        $davor = $s[0]
      }
      foreach ($t in @($a.frage, $a.erklaerung, $a.loesung, $a.einheit) + @($a.optionen) + @($a.schritte) + @($a.paare | ForEach-Object { $_ }) + @($a.weg | ForEach-Object { $_ } | Where-Object { $_ -is [string] }) + @($a.rechnung) + @($a.rueck) + @($a.fallen | Where-Object { $_ } | ForEach-Object { $_[1] })) {
        if (-not $t) { continue }
        if (([regex]::Matches($t, '\$').Count % 2) -ne 0) { [void]$fehler.Add("${hier}: ungerade Zahl von Dollarzeichen") }
        foreach ($m in [regex]::Matches($t, '\\([a-zA-Z]+)')) { if ($befehle -notcontains $m.Groups[1].Value) { [void]$fehler.Add("${hier}: unbekannter Formelbefehl \$($m.Groups[1].Value)") } }
      }
    }
  }
}
$belegt = $null
# Tagesplan: jeden Tag 5 verschiedene vorhandene Aufgaben, mindestens 7 Tage im Voraus
$plan = Read-Json (Join-Path $ordner 'plan.json'); $laengen = @{}
# Grundkurse (gA) bekommen nie eA-Aufgaben, weder im Plan noch als aktuelles Thema oder in den Tagesdateien
$eaIds = @($index.bausteine.PSObject.Properties | ForEach-Object { $_.Value } | Where-Object { $_.ea } | ForEach-Object { $_.id })
foreach ($k in 'Q1gA', 'Q2gA') { foreach ($x in @($index.kurse.$k.aktuell) + @($index.kurse.$k.tage | ForEach-Object { $_.bausteine })) { if ($eaIds -contains $x) { [void]$fehler.Add("${k}: $x ist eA, darf im Grundkurs nicht vorkommen") } } }
foreach ($k in 'E', 'Q1gA', 'Q1eA', 'Q2gA') {
  # Die Lernpfade reichen bis zum Lernstand, ohne Eintrag wären alle Themen sichtbar
  if (-not $index.kurse.$k.stand -or -not $index.kurse.$k.behandelt) { [void]$fehler.Add("${k}: kein Lernstand eingetragen, stand.pl ausführen") }
  if (-not $plan.$k.((Get-Date).AddDays(7).ToString('yyyy-MM-dd'))) { [void]$fehler.Add("Plan ${k}: reicht keine 7 Tage voraus, plan.pl ausführen") }
  foreach ($t in $plan.$k.PSObject.Properties) {
    if (@($t.Value | Select-Object -Unique).Count -ne 5) { [void]$fehler.Add("Plan ${k} $($t.Name): nicht 5 verschiedene Aufgaben") }
    foreach ($v in $t.Value) {
      $q, $n = $v -split '#'; if ($k -like '*gA' -and $eaIds -contains ($q -replace '^kleine/')) { [void]$fehler.Add("Plan ${k} $($t.Name): $v ist eine eA-Aufgabe") }; $pfadZu = if ($q -match '/') { "$q.json" } else { "skript/$q.json" }
      if (-not $laengen.ContainsKey($q)) { $d = Join-Path $ordner $pfadZu; $laengen[$q] = if (Test-Path $d) { @((Read-Json $d).aufgaben).Count } else { 0 } }
      if ([int]$n -ge $laengen[$q]) { [void]$fehler.Add("Plan ${k} $($t.Name): $v gibt es nicht") }
    }
  }
}
foreach ($s in (Read-Json (Join-Path $ordner '..\sockis\index.json'))) {
  if ($s.frei -and $s.name -and $s.farbe -match '^#[0-9a-f]{6}$') { continue } # anderes Shirt, für alle da
  $tag = [datetime]::MinValue
  if (-not [datetime]::TryParseExact($s.woche, 'yyyy-MM-dd', [Globalization.CultureInfo]::InvariantCulture, 'None', [ref]$tag) -or $tag.DayOfWeek -ne 'Monday') { [void]$fehler.Add("Socki $($s.id): woche ist kein Montag") }
  $n = if ($null -eq $s.wochen) { 1 } else { $s.wochen }
  if ($n -isnot [int] -or $n -lt 1) { [void]$fehler.Add("Socki $($s.id): wochen ist keine ganze Zahl ab 1"); $n = 1 }
  if ($belegt -and $tag -lt $belegt) { [void]$fehler.Add("Socki $($s.id): Woche ist schon vergeben") }
  $belegt = $tag.AddDays(7 * $n)
  if (-not $s.name -or ($s.farbe -notmatch '^#[0-9a-f]{6}$' -and -not (Test-Path (Join-Path $ordner "..\sockis\$($s.id).png")))) { [void]$fehler.Add("Socki $($s.id): Name oder Bild fehlt") }
}
if ($fehler.Count) { $fehler | ForEach-Object { "FEHLER  $_" }; exit 1 }
"Alles in Ordnung: $anzahl Aufgaben geprüft."
