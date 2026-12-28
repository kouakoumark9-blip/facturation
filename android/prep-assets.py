import sys,shutil,os
root,dst=sys.argv[1],sys.argv[2]
for f in ['index.html','manifest.webmanifest']: shutil.copy(os.path.join(root,f),dst)
for d in ['css','js','vendor','img']: shutil.copytree(os.path.join(root,d),os.path.join(dst,d))
# pas de service worker dans l'application : tout est déjà embarqué
os.remove(os.path.join(dst,'js','pwa.js')) if os.path.exists(os.path.join(dst,'js','pwa.js')) and False else None
shutil.copy(os.path.join(root,'android','offline.html'),dst)
