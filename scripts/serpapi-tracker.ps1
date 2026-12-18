# Teste local no Windows. A chave vai apenas para o ambiente do processo filho.
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()
$form = New-Object System.Windows.Forms.Form
$form.Text = 'Minha Oficina - Teste da Tracker 2026'
$form.StartPosition = 'CenterScreen'
$form.ClientSize = New-Object System.Drawing.Size(540, 302)
$form.FormBorderStyle = 'FixedDialog'
$form.MaximizeBox = $false
$form.Font = New-Object System.Drawing.Font('Segoe UI', 10)
$info = New-Object System.Windows.Forms.Label
$info.SetBounds(20, 16, 500, 68)
$info.Text = "Chevrolet Tracker 1.2 Turbo 2026 - Google via SerpApi`r`nUma pesquisa no plano Free, sem consultar a placa.`r`nCole abaixo apenas a chave do SerpApi. Ela fica oculta."
$field = New-Object System.Windows.Forms.TextBox
$field.SetBounds(20, 86, 500, 28)
$field.UseSystemPasswordChar = $true
$field.MaxLength = 256
$testButton = New-Object System.Windows.Forms.Button
$testButton.SetBounds(20, 126, 240, 36)
$testButton.Text = 'Testar busca gratuita'
$closeButton = New-Object System.Windows.Forms.Button
$closeButton.SetBounds(400, 126, 120, 36)
$closeButton.Text = 'Fechar'
$closeButton.DialogResult = 'Cancel'
$status = New-Object System.Windows.Forms.Label
$status.SetBounds(20, 178, 500, 112)
$status.Text = 'A chave fica somente na memoria durante o teste.'
$form.Controls.AddRange(@($info, $field, $testButton, $closeButton, $status))
$form.AcceptButton = $testButton
$form.CancelButton = $closeButton
$form.Add_Shown({ $form.Activate(); $field.Focus() })
$testButton.Add_Click({
    if ($field.Text.Trim() -notmatch '^[a-zA-Z0-9_-]{32,200}$') {
        $status.Text = 'Cole somente a chave privada do SerpApi.'
        $field.Clear()
        return
    }
    $testButton.Enabled = $false
    $status.Text = 'Conferindo o plano gratuito e buscando o manual...'
    $status.Refresh()
    $child = New-Object System.Diagnostics.Process
    try {
        $child.StartInfo.FileName = (Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
        $child.StartInfo.WorkingDirectory = $PSScriptRoot
        $child.StartInfo.Arguments = 'check-tracker.js'
        $child.StartInfo.UseShellExecute = $false
        $child.StartInfo.CreateNoWindow = $true
        $child.StartInfo.RedirectStandardOutput = $true
        $child.StartInfo.StandardOutputEncoding = [System.Text.Encoding]::UTF8
        $child.StartInfo.EnvironmentVariables['SERPAPI_API_KEY'] = $field.Text.Trim()
        $child.StartInfo.EnvironmentVariables.Remove('TAVILY_API_KEY')
        $child.StartInfo.EnvironmentVariables.Remove('GEMINI_API_KEY')
        $field.Clear()
        [void]$child.Start()
        $child.StartInfo.EnvironmentVariables.Remove('SERPAPI_API_KEY')
        $status.Text = $child.StandardOutput.ReadToEnd().Trim()
        $child.WaitForExit()
        if ($child.ExitCode -ne 0) { $testButton.Enabled = $true }
    } catch {
        $status.Text = 'Falha ao iniciar o teste local.'
        $testButton.Enabled = $true
    } finally {
        $field.Clear()
        $child.Dispose()
    }
})
try { [void]$form.ShowDialog() } finally { $form.Dispose() }
