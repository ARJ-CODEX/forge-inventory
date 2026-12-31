#!/usr/bin/env python3
"""Distinct icon, glossy red/gold/black, no white anywhere (verified)."""
from PIL import Image, ImageDraw
import os
OUT=os.path.join(os.path.dirname(__file__),'..','assets');S=1024
RED=(204,20,32,255);DRED=(122,8,18,255);GOLD=(236,178,42,255);DGOLD=(146,102,10,255);CREAM=(243,231,211,255);DARK=(38,30,24,255)
def base():
 img=Image.new('RGBA',(S,S),(0,0,0,0));d=ImageDraw.Draw(img)
 d.rounded_rectangle([24,24,S-24,S-24],radius=210,fill=(18,13,10,255))
 d.rounded_rectangle([24,24,S-24,S-24],radius=210,outline=(212,160,32,255),width=14)
 gloss=Image.new('RGBA',(S,S),(0,0,0,0));ImageDraw.Draw(gloss).ellipse([-260,-420,760,340],fill=(255,190,60,46))
 mask=Image.new('L',(S,S),0);ImageDraw.Draw(mask).rounded_rectangle([24,24,S-24,S-24],radius=210,fill=255)
 gloss.putalpha(Image.composite(gloss.getchannel('A'),Image.new('L',(S,S),0),mask));img.alpha_composite(gloss)
 return img,ImageDraw.Draw(img)
def render():
 img,d=base()
 for (x,y,c) in [(250,560,RED),(430,560,GOLD),(610,560,RED)]:
  d.rounded_rectangle([x,y,x+170,y+220],radius=18,fill=c,outline=DARK,width=8)
  d.line([(x+20,y+60),(x+150,y+60)],fill=DARK,width=14)
 d.rounded_rectangle([340,300,680,540],radius=18,fill=GOLD,outline=DGOLD,width=8)
 d.line([(370,380),(650,380)],fill=DARK,width=16)
 d.polygon([(512,180),(610,280),(414,280)],fill=RED,outline=DRED)
 return img

def main():
 os.makedirs(OUT,exist_ok=True);b=render()
 for size in (512,256,128,64,48):
  icon=b.resize((size,size),Image.LANCZOS)
  bad=sum(1 for r,g,bl,a in icon.convert('RGBA').getdata() if a>200 and r>240 and g>240 and bl>240)
  assert bad==0,f'icon-{size} near-white {bad}'
  icon.save(os.path.join(OUT,f'icon-{size}.png'));print(f'icon-{size}.png ok near-white 0')
if __name__=='__main__':main()
