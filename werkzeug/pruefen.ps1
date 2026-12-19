# Prüft Aufbau und Vollständigkeit aller Tagesaufgaben. Ob die Mathematik stimmt, prüft das Skript nicht.
$ErrorActionPreference = 'Stop'
$ordner = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\docs\aufgaben'))
$fehler = New-Object Collections.ArrayList
$anzahl = 0
function Read-Json($p) { [IO.File]::ReadAllText($p, [Text.Encoding]::UTF8) | ConvertFrom-Json }
$befehle = 'frac','sqrt','int','lim','text','cdot','to','infty','pi','approx','le','ge','ne','pm','circ','times','vec','vektor'

$index = Read-Json (Join-Path $ordner 'index.json')
foreach ($kurs in $index.kurse.PSObject.Properties) {
  foreach ($doppelt in ($kurs.Value.tage | Group-Object datum | Where-Object Count -gt 1)) { [void]$fehler.Add("$($kurs.Name): $($doppelt.Name) steht doppelt im Index") }
  foreach ($tag in $kurs.Value.tage) {
    $ort = "$($kurs.Name)/$($tag.datum)"
    if ($tag.datum -notmatch '^\d{4}-\d\d-\d\d$' -or -not $tag.titel) { [void]$fehler.Add("${ort}: Datum oder Titel fehlt") }
    $datei = Join-Path $ordner "$($kurs.Name)\$($tag.datum).json"
    if (-not (Test-Path $datei)) { [void]$fehler.Add("${ort}: Datei fehlt"); continue }
    try { $liste = @((Read-Json $datei).aufgaben) } catch { [void]$fehler.Add("${ort}: kein gültiges JSON"); continue }
    if ($liste.Count -ne 5) { [void]$fehler.Add("${ort}: $($liste.Count) statt 5 Aufgaben") }
    for ($i = 0; $i -lt $liste.Count; $i++) {
      $a = $liste[$i]; $anzahl++; $hier = "$ort Aufgabe $($i + 1)"
      if (-not $a.frage -or -not $a.erklaerung) { [void]$fehler.Add("${hier}: Frage oder Erklärung fehlt") }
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
if ($fehler.Count) { $fehler | ForEach-Object { "FEHLER  $_" }; exit 1 }
"Alles in Ordnung: $anzahl Aufgaben geprüft."
