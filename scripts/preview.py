import argparse
import os
import uvicorn
p=argparse.ArgumentParser()
p.add_argument('--host',default='127.0.0.1')
p.add_argument('--port',type=int,default=8000)
p.add_argument('--strictPort',action='store_true')
a=p.parse_args()
os.environ['BASIR_QA']='1'
uvicorn.run('basir_api:app',app_dir=os.getcwd(),host=a.host,port=a.port)
