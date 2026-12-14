#pragma once
#include "../craft.hpp"
#ifdef __OBJC__
#import <CoreGraphics/CoreGraphics.h>
#endif

namespace jf::curtain {
// The last print layer is exclusive to this stage. This layout is
// shared by the print shop and the small cards in the street model.
struct Tickets {
    struct Area {float x,y,w,h;};
    static constexpr int layer=PAGES;
    static Area spot(int i){
        if(i<10)return {3.f+(i%2)*72,4.f+(i/2)*43,67,39};
        if(i<18)return {151.f,4.f+(i-10)*17,55,10};
        return {4,221,154,68};
    }
    static void put(Mesh& g,V o,float width,float height,int index){
        auto r=spot(index);
        g.patch(1,1,[&](float u,float v){
            V p=o+V{(u-.5f)*width,(v-.5f)*height,0};
            return Vertex(p,Paint(0xeedcba,PRINT,.742f),
                      Q{(r.x+u*r.w)/210,(r.y+v*r.h)/297,float(layer),0},Z);
        });
    }
#ifdef __OBJC__
    template<class Press> static void typeset(Press& stock){
        auto c=stock.c;
        CGContextSaveGState(c);CGContextScaleCTM(c,stock.w/210.,stock.h/297.);
        constexpr unsigned paper=0xfff1d2,green=0x124239,ink=0x31241c,amber=0xd38c47;
        stock.rect(0,0,210,297,paper);
        NSString *label[]={@"Seeded rye",@"Sourdough",@"Baguette",@"Sesame",@"Brioche",
                           @"Brown loaf",@"Bâtard",@"Ficelle",@"Oat loaf",@"Country white"};
        NSString *price[]={@"4.50",@"5.00",@"2.50",@"3.00",@"4.00",@"3.50",@"4.00",@"2.00",@"3.50",@"4.25"};
        for(int i=0;i<=18;i++){
            auto a=spot(i);
            CGContextSaveGState(c);CGContextTranslateCTM(c,a.x,a.y);
            if(i<10){
                stock.rect(0,0,a.w,a.h,paper);
                stock.stroke({{2,2},{65,2},{65,37},{2,37},{2,2}},.63f,amber);
                float size=i==9?7.6f:8.36f;
                float width=std::min(58.f,size*.532f*float(label[i].length));
                stock.type(label[i],.5f*(a.w-width),23,size,ink,@"Georgia-Bold",width);
                stock.rect(26,18,15,.51f,amber);
                stock.type(price[i],23,6,9.41f,green,stock.book,21);
                for(float s:{-1.f,1.f})stock.dot(33.5f+22*s,10,1.17f,amber);
            }else if(i<18){
                NSString *unit=[NSString stringWithFormat:@"%d%c",1+(i-10)/2,(i%2?'B':'A')];
                stock.rect(0,0,a.w,a.h,0xf3e4c9);
                stock.type(unit,3,1.95f,7.68f,ink);
                stock.rect(18,4.57f,33,.42f,0xb5a583);
            }else{
                stock.rect(-1,-1,a.w+2,a.h+2,green);
                stock.stroke({{2,2},{152,2},{152,66},{2,66},{2,2}},1.35f,amber);
                stock.type(@"O P E N",21,21,32,paper,@"Georgia-Bold",111);
                for(float s:{-1.f,1.f}){
                    stock.dot(77+65*s,33,2.2f,amber);
                    stock.rect(77+11*s-(s<0?32:0),11,32,.85f,amber);
                }
                stock.dot(77,11.2f,2.07f,amber);
            }
            CGContextRestoreGState(c);
        }
        CGContextRestoreGState(c);CGContextFlush(c);
    }
#endif
};
} // namespace jf::curtain
