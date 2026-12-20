# Stellt eine Socki-Zeichnung mit weissem Hintergrund frei und legt sie als docs/sockis/<Id>.png ab.
# Beispiel: .\werkzeug\socki.ps1 -Bild zeichnung.png -Id baustelle -Unten 1095
# Unten: Pixelzeile, an der der Koerper gerade abgeschnitten wird (0 = nicht schneiden).
# Danach in docs/sockis/index.json eintragen: id, name und woche (der Montag der Woche).
param([Parameter(Mandatory)][string]$Bild, [Parameter(Mandatory)][string]$Id, [int]$Unten = 0, [int]$Breite = 480)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @'
using System; using System.Collections.Generic; using System.Drawing; using System.Drawing.Imaging; using System.Runtime.InteropServices;
public static class Freisteller {
  public static Bitmap Los(string pfad, int unten) {
    Bitmap b; using (var roh = new Bitmap(pfad)) {
      int hoch = unten > 0 ? Math.Min(unten, roh.Height) : roh.Height;
      b = new Bitmap(roh.Width, hoch, PixelFormat.Format32bppArgb);
      using (var g = Graphics.FromImage(b)) { g.Clear(Color.White); g.DrawImage(roh, new Rectangle(0, 0, roh.Width, roh.Height)); }
    }
    int w = b.Width, h = b.Height; var r = new Rectangle(0, 0, w, h);
    var d = b.LockBits(r, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb); var p = new byte[w * h * 4]; Marshal.Copy(d.Scan0, p, 0, p.Length);
    var ring = new byte[w * h]; var q = new Queue<int>();
    Func<int, bool> weiss = i => p[4 * i] > 249 && p[4 * i + 1] > 249 && p[4 * i + 2] > 249;
    Action<int> start = i => { if (ring[i] == 0 && weiss(i)) { ring[i] = 1; q.Enqueue(i); } };
    for (int x = 0; x < w; x++) start(x);
    for (int y = 0; y < h; y++) { start(y * w); start(y * w + w - 1); }
    // von aussen fluten, danach zwei Pixel Rand weich ausblenden
    while (q.Count > 0) {
      int i = q.Dequeue(), x = i % w, y = i / w;
      for (int k = 0; k < 4; k++) {
        int nx = x + (k == 0 ? 1 : k == 1 ? -1 : 0), ny = y + (k == 2 ? 1 : k == 3 ? -1 : 0);
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        int n = ny * w + nx; if (ring[n] != 0) continue;
        if (ring[i] == 1 && weiss(n)) { ring[n] = 1; q.Enqueue(n); }
        else if (ring[i] < 3) { ring[n] = (byte)(ring[i] + 1); q.Enqueue(n); }
      }
    }
    for (int i = 0; i < ring.Length; i++) {
      if (ring[i] == 0) continue;
      int a = ring[i] == 1 ? 0 : 255 - Math.Min(p[4 * i], Math.Min(p[4 * i + 1], p[4 * i + 2]));
      for (int c = 0; c < 3; c++) p[4 * i + c] = a == 0 ? (byte)0 : (byte)Math.Max(0, Math.Min(255, 255 - (255 - p[4 * i + c]) * 255 / a));
      p[4 * i + 3] = (byte)a;
    }
    int l = w, o = h, re = 0, u = 0;
    for (int i = 0; i < ring.Length; i++) if (p[4 * i + 3] > 8) { int x = i % w, y = i / w; l = Math.Min(l, x); re = Math.Max(re, x); o = Math.Min(o, y); u = Math.Max(u, y); }
    Marshal.Copy(p, 0, d.Scan0, p.Length); b.UnlockBits(d);
    return b.Clone(new Rectangle(l, o, re - l + 1, u - o + 1), PixelFormat.Format32bppArgb);
  }
}
'@
$frei = [Freisteller]::Los((Resolve-Path $Bild).Path, $Unten)
$rand = [int]($Breite * 0.03); $innen = $Breite - 2 * $rand; $hoch = [int]($frei.Height * $innen / $frei.Width)
$aus = New-Object Drawing.Bitmap $Breite, ($hoch + 2 * $rand), ([Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [Drawing.Graphics]::FromImage($aus); $g.InterpolationMode = 'HighQualityBicubic'; $g.PixelOffsetMode = 'HighQuality'
$g.DrawImage($frei, $rand, 2 * $rand, $innen, $hoch)   # oben Luft zum Huepfen, unten buendig
$ziel = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\docs\sockis')); [void](New-Item -ItemType Directory -Force $ziel)
$aus.Save("$ziel\$Id.png", [Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $frei.Dispose(); $aus.Dispose()
"$ziel\$Id.png: $([int]((Get-Item "$ziel\$Id.png").Length / 1KB)) KB"
