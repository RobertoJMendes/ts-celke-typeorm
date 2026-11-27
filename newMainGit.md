Ótimo, você já está dentro da pasta do projeto e na branch main. Vamos fazer o passo a passo aí mesmo no seu terminal.

Passo 1: Verifique se há alterações pendentes

Rode:
bash
git status
Use o código com cuidado.
• Se aparecer nothing to commit, working tree clean: pode seguir direto para o Passo 2.
• Se houver arquivos modificados: tudo bem, eles serão levados junto para a nova branch sem alterar a main.

Passo 2: Crie a nova branch e entre nela

Escolha um nome para sua branch (sem espaços, usando hífen) e rode:
bash
# git switch -c nome-da-sua-branch
# git switch -c newMain
Use o código com cuidado.
(Exemplo: git switch -c dev ou git switch -c feat-usuarios).

Passo 3: Confirme onde você está

Rode novamente:
bash
# git branch
Use o código com cuidado.
O asterisco (*) agora deve estar ao lado da nova branch, e a main continua lá parada e intacta.
Rode esses comandos e me mande a saída do terminal (ou diga se quer subir essa nova branch para o GitHub) para seguirmos para o próximo passo.

# git commit -m "newMain -v atual"

