# Prüft Aufbau und Vollständigkeit aller Aufgaben. Ob die Mathematik stimmt, prüft das Skript nicht.
$ErrorActionPreference = 'Stop'
$ordner = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\docs\aufgaben'))
$fehler = New-Object Collections.ArrayList
$script:anzahl = 0
function Read-Json($p) { [IO.File]::ReadAllText($p, [Text.Encoding]::UTF8) | ConvertFrom-Json }
$befehle = 'frac','sqrt','int','sum','lim','text','cdot','to','infty','pi','approx','le','ge','ne','pm','circ','times','vec','vektor','matrix','binom','overline','cap','cup','sigma','mu','Omega'

$index = Read-Json (Join-Path $ordner 'index.json')
$auftraege = New-Object Collections.ArrayList
$bausteinIds = @($index.bausteine.PSObject.Properties | ForEach-Object { $_.Value | ForEach-Object { $_.id } })
foreach ($jahr in $index.bausteine.PSObject.Properties) {
  foreach ($b in $jahr.Value) {
    [void]$auftraege.Add(@{ ort = "skript/$($b.id)"; soll = $b.anzahl })
    if (-not $b.titel -or -not $b.seiten) { [void]$fehler.Add("skript/$($b.id): Titel oder Seiten fehlen") }
    foreach ($s in $b.seiten) { if (-not (Test-Path (Join-Path $ordner "..\skript\$s.jpg"))) { [void]$fehler.Add("skript/$($b.id): Bild $s fehlt") } }
  }
}
foreach ($kurs in $index.kurse.PSObject.Properties) {
  foreach ($doppelt in ($kurs.Value.tage | Group-Object datum | Where-Object Count -gt 1)) { [void]$fehler.Add("$($kurs.Name): $($doppelt.Name) steht doppelt im Index") }
  foreach ($tag in $kurs.Value.tage) {
    $ort = "$($kurs.Name)/$($tag.datum)"
    if ($tag.datum -notmatch '^\d{4}-\d\d-\d\d$' -or -not $tag.titel) { [void]$fehler.Add("${ort}: Datum oder Titel fehlt") }
    [void]$auftraege.Add(@{ ort = $ort; soll = 5 })
  }
}
foreach ($auftrag in $auftraege) {
  & {
    $ort = $auftrag.ort
    $datei = Join-Path $ordner "$ort.json"
    if (-not (Test-Path $datei)) { [void]$fehler.Add("${ort}: Datei fehlt"); return }
    try { $liste = @((Read-Json $datei).aufgaben) } catch { [void]$fehler.Add("${ort}: kein gültiges JSON"); return }
    if ($liste.Count -ne $auftrag.soll) { [void]$fehler.Add("${ort}: $($liste.Count) statt $($auftrag.soll) Aufgaben") }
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
        default { [void]$fehler.Add("${hier}: unbekannter Typ '$($a.typ)'") }
      }
      foreach ($t in @($a.frage, $a.erklaerung, $a.loesung, $a.einheit) + @($a.optionen) + @($a.schritte) + @($a.paare | ForEach-Object { $_ })) {
        if (-not $t) { continue }
        if (([regex]::Matches($t, '\$').Count % 2) -ne 0) { [void]$fehler.Add("${hier}: ungerade Zahl von Dollarzeichen") }
        foreach ($m in [regex]::Matches($t, '\\([a-zA-Z]+)')) { if ($befehle -notcontains $m.Groups[1].Value) { [void]$fehler.Add("${hier}: unbekannter Formelbefehl \$($m.Groups[1].Value)") } }
      }
    }
  }
}
foreach ($s in (Read-Json (Join-Path $ordner '..\sockis\index.json'))) {
  if ($s.frei -and $s.name -and $s.farbe -match '^#[0-9a-f]{6}$') { continue } # anderes Shirt, für alle da
  $tag = [datetime]::MinValue
  if (-not [datetime]::TryParseExact($s.woche, 'yyyy-MM-dd', [Globalization.CultureInfo]::InvariantCulture, 'None', [ref]$tag) -or $tag.DayOfWeek -ne 'Monday') { [void]$fehler.Add("Socki $($s.id): woche ist kein Montag") }
  if (-not $s.name -or ($s.farbe -notmatch '^#[0-9a-f]{6}$' -and -not (Test-Path (Join-Path $ordner "..\sockis\$($s.id).png")))) { [void]$fehler.Add("Socki $($s.id): Name oder Bild fehlt") }
}
if ($fehler.Count) { $fehler | ForEach-Object { "FEHLER  $_" }; exit 1 }
"Alles in Ordnung: $anzahl Aufgaben geprüft."
