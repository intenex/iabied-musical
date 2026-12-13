#pragma once
#import <CoreGraphics/CoreGraphics.h>
#import <CoreText/CoreText.h>
#include "craft.hpp"

// Small editions of the fictional family's paperwork. No input images, services
// or downloaded fonts. Layout is in mm, type runs left-to-right, Y is up.
namespace jf {
struct PrintShop {
    static constexpr int w=1280,h=1792;
    vector<uint8_t> data;
    CGContextRef c;
    PrintShop():data(w*h*4){
        auto space=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
        c=CGBitmapContextCreate(data.data(),w,h,8,w*4,space,uint32_t(kCGImageAlphaPremultipliedLast)|uint32_t(kCGBitmapByteOrder32Big));
        CGColorSpaceRelease(space);
        if(!c)throw std::runtime_error("Cannot create print atlas");
    }
    ~PrintShop(){CGContextRelease(c);}
    void color(unsigned k){
        V v=rgb(k);CGContextSetRGBFillColor(c,v.x,v.y,v.z,1);CGContextSetRGBStrokeColor(c,v.x,v.y,v.z,1);
    }
    void rect(float x,float y,float a,float b,unsigned k){
        color(k);CGContextFillRect(c,CGRectMake(x,y,a,b));
    }
    void dot(float x,float y,float r,unsigned k){
        color(k);CGContextFillEllipseInRect(c,CGRectMake(x-r,y-r,r*2,r*2));
    }
    void stroke(const vector<Pair>& pts,float width,unsigned k){
        color(k);CGContextBeginPath(c);CGContextMoveToPoint(c,pts[0].x,pts[0].y);
        CGContextSetLineCap(c,kCGLineCapRound);CGContextSetLineJoin(c,kCGLineJoinRound);
        CGContextSetLineWidth(c,width);
        for(int i=1;i<int(pts.size());i++)CGContextAddLineToPoint(c,pts[i].x,pts[i].y);
        CGContextStrokePath(c);
    }
    NSString *label=@"AvenirNext-DemiBold", *script=@"ChalkboardSE-Bold", *book=@"Georgia";
    void type(NSString *s,float x,float y,float size,unsigned k,NSString *font=nil,float room=0){
        auto f=CTFontCreateWithName((__bridge CFStringRef)(font?:label),size,nullptr);
        NSDictionary *attrs=@{(__bridge NSString*)kCTFontAttributeName:(__bridge id)f,
          (__bridge NSString*)kCTForegroundColorFromContextAttributeName:@YES};
        auto str=[[NSAttributedString alloc]initWithString:s attributes:attrs];
        auto line=CTLineCreateWithAttributedString((__bridge CFAttributedStringRef)str);
        double length=CTLineGetTypographicBounds(line,nullptr,nullptr,nullptr);
        color(k);
        CGContextSetTextMatrix(c,CGAffineTransformMakeScale(room>0&&length>room?room/length:1,1));
        CGContextSetTextPosition(c,x,y);CTLineDraw(line,c);
        CFRelease(line);CFRelease(f);
    }
    void logo(float x,float y,float s){
        dot(x,y,s,0x2d5294);
        stroke({{x-s*.42f,y-s*.33f},{x,y+s*.55f},{x+s*.43f,y-s*.33f}},s*.19f,0xfffae7);
        dot(x,y-s*.38f,s*.12f,0xffce57);
    }
    void offer(){
        unsigned navy=0x202d49;
        logo(24,272,8);type(@"GALVANIC",38,269,9,navy);
        rect(16,251,178,.8,0xa4b4bd);
        type(@"Offer of",15,221,23,navy);
        type(@"Employment",15,197,23,navy);
        type(@"Senior Infrastructure Engineer",17,181,8,0x395888);
        for(int i=0;i<4;i++)rect(17,163-i*5,i==3?98:168-9*(i%2),1.35,0xa1958a);
        int y=128;
        for(NSString *s in @[@"Stock options",@"Relocation support",@"Company fleece vest"]){
            dot(20,y+2,1.4,0x315883);type(s,27,y,6.8,navy);y-=11;
        }
        rect(16,73,149,14,0xffcf51);type(@"Please reply by 9:00 a.m.",19,77,8,navy);
        stroke({{21,36},{46,56},{34,38},{54,48},{49,39},{66,46},{62,40},{91,42}},.83,0x283653);
        rect(16,34,87,.44,navy);type(@"Talent Team",17,25,5.3,navy);
    }
    void cover(){
        unsigned navy=0x1b304f;
        logo(24,273,7.2);
        type(@"GALVANIC",37,270,9.1,navy);
        rect(16,254,177,.85,0xb4babc);
        type(@"Offer of",15,214,26,navy);
        type(@"Employment",15,187,26,navy);
        rect(16,175,126,2.1,0xe7ad44);
        type(@"Senior Infrastructure Engineer",16,148,8.7,0x405f82);
        for(int i=0;i<5;i++)rect(16,126-i*5,137-7*(i%3),1.17,0xb1a699);
        rect(16,30,176,.68,0xa7a498);
        type(@"Private & confidential",16,19,4.86,0x927a66);
    }
    void terms(){
        unsigned ink=0x212533, muted=0x665f62,carmine=0xaa3034;
        type(@"TERMS & CONDITIONS",25,259,8,ink);
        rect(25,252,160,.56,muted);
        type(@"14.",25,231,8,muted,book);
        type(@"One (1) fleece vest.",43,231,11,ink,book);
        type(@"Non-transferable.",43,217,11,ink,book);
        type(@"15.",25,193,8,muted,book);
        type(@"You will help build the",43,193,11,ink,book);
        type(@"smartest AI on Earth.",43,179,11,ink,book);
        rect(25,161,160,.47,muted);
        type(@"16.",25,137,8,muted,book);
        type(@"If anyone builds it,",43,137,14.7,ink,@"Georgia-Bold",143);
        type(@"everyone dies.",43,119,14.7,ink,@"Georgia-Bold");
        type(@"T H E   M U S I C A L",43,97,10,carmine,@"AvenirNext-Bold");
        rect(26,46,157,.56,muted);type(@"Signed",26,36,6.5,muted,book);
        type(@"16 / 16",162,16,5.2,muted);
    }
    void school(){
        unsigned pencil=0x2d3e64;
        for(int i=0;i<22;i++)rect(0,16+i*12,210,.46,0xbacfd7);
        rect(21,0,.6,297,0xe6adac);
        type(@"Ada",143,268,11,pencil,script);
        type(@"PRIME NUMBERS",26,236,19,pencil,script,173);
        stroke({{29,230},{82,228},{192,231}},2,0xeda042);
        for(int i=0;i<3;i++){
            int n=i==0?6:i==1?7:12,w=i==0?3:i==1?7:4;
            float y=198-i*49;
            type([NSString stringWithFormat:@"%d",n],26,y-4,14,pencil,script);
            for(int j=0;j<n;j++){
                float x=57+12*(j%w)+sinf(j*4)*.8f;
                float dy=6*(n/w-1)-12*(j/w)+cosf(j)*1.4f;
                dot(x,y+dy,3.7,i==1?0xd7783a:0x367e80);
            }
            if(i==1)type(@"PRIME",143,y-4,13,0xb33547,script,59);
            else type(@"rows!",137,y-3,12,pencil,script);
        }
        type(@"2  3  5  7  11  13  17  19  23",24,53,12,pencil,script,175);
        type(@"Great!",115,19,15,0xbd3e49,@"Noteworthy-Bold");
        stroke({{169,29},{178,16},{194,40}},3.4,0xc5324a);
    }
    void kid(float x,float y,float s,unsigned shirt,float hair,bool dress){
        CGContextSaveGState(c);CGContextTranslateCTM(c,x,y);CGContextScaleCTM(c,s,s);
        stroke({{-12,3},{-5,3},{-4,30},{6,30},{8,3},{15,3}},3,0x614135);
        stroke({{-31,43},{-22,38},{-4,53},{6,53},{23,39},{34,52}},3,0x614135);
        for(int j=0;j<10;j++){
            float w=8+float(j)*.48f*(dress?3:.3f);
            stroke({{-w,57-j*3.f},{w,56-j*3.1f}},4,shirt);
        }
        dot(0,74,16,0xe0a06a);
        for(int j=0;j<14;j++){
            float t=-1.54f+j*.235f;dot(15*sinf(t),74+cosf(t)*13,hair,0x3b2724);
        }
        if(dress)dot(12,95,8,0x3b2724);
        dot(-6,74,1.8,0x342431);dot(6,74,1.8,0x342431);
        stroke({{-6,68},{0,65},{6,69}},1.5,0x692423);
        CGContextRestoreGState(c);
    }
    void drawing(){
        dot(39,240,21,0xffc134);
        for(int j=0;j<12;j++){
            P d={sinf(j*.524f),cosf(j*.524f)},p={39,240};stroke({p+d*25,p+d*36},3.1,0xe89033);
        }
        for(int j=0;j<16;j++)stroke({{j*14.f,59},{5+j*14.f,78+6*cosf(j)},{12+j*14.f,57}},3.3,0x82a436);
        kid(46,72,1.18,0x446aac,5,false);kid(104,71,.76,0xf09433,5,true);kid(160,72,1.11,0xa03c62,4,true);
        type(@"DAD   ME   AUNT JUNE",14,27,14,0x533f49,script,185);
    }
    void scenery(int id){
        unsigned sky=id==PHOTO?0xd5e6de:0xf4c28e;
        rect(9,27,192,260,sky);dot(69,212,46,0xfff4c5);
        for(int k=0;k<12;k++)rect(9+k*16,29,16,103+37*sinf(k*.8f),0x577586);
        rect(9,27,192,71,0x376475);
        if(id==PHOTO){kid(70,51,1,0xeca53d,6,true);kid(129,51,1.21,0x598790,5,false);}
        else for(int i=0;i<4;i++)stroke({{118.f+16*i,214.f+i*8},{124.f+16*i,210.f+i*8},{130.f+16*i,215.f+i*8}},1.7,0x64403d);
    }
    void screen(bool phone,bool feed){
        rect(0,0,210,297,phone?0x1b2d47:0x262e49);
        if(phone&&!feed){
            type(@"3:38",42,218,54,0xffffff);
            rect(8,124,194,56,0xf6f3ec);
            logo(22,168,7);type(@"Galvanic",34,164,9,0x1f2d40);
            type(@"Welcome aboard?",16,147,11,0x182137);
            type(@"Your offer expires at 9:00 a.m.",16,135,8,0x223955);
            rect(68,7,74,2,0xffffff);
        }else{
            rect(0,281,210,16,0xf2f1ea);rect(0,0,46,281,0x3a4767);
            for(int j=0;j<12;j++){
                dot(9,261-19*j,3,0x9abccc);
                rect(16,260-j*19,20,2,0xb0ced5);
            }
            for(int k=0;k<5;k++){
                float y=231-52*k;
                rect(55,y,146,42,0xeff4f4);
                dot(65,y+32,5,k%2?0xea965e:0x418c89);
                rect(75,y+30,37,4,0x385574);
                for(int j=0;j<3;j++)rect(75,y+20-6*j,94+23*cosf(j+k),2,0x94acb4);
            }
        }
    }
    void page(Page id){
        CGContextSaveGState(c);CGContextScaleCTM(c,w/210.,h/297.);
        rect(0,0,210,297,0xfffaeb);
        switch(id){
            case OFFER:offer();break;
            case COVER:cover();break;
            case TERMS:terms();break;
            case SCHOOL:school();break;
            case CRAYON:drawing();break;
            case CHAT:case FEED:case MAIL:screen(id!=MAIL,id==FEED);break;
            case ICECREAM:
                rect(0,0,210,297,0xf6d395);rect(0,21,210,8,0xa74733);rect(0,268,210,8,0xa74733);
                dot(105,154,83,0xf8edcd);
                type(@"VANILLA",35,148,32,0x7d3034,@"Georgia-Bold",140);
                type(@"ice cream",49,108,23,0x7d3034,@"Georgia-Italic");
                break;
            case CALENDAR:
                rect(0,239,210,58,0xad4638);type(@"THURSDAY",18,254,23,0xffffff);
                for(int j=0;j<31;j++)type([NSString stringWithFormat:@"%d",j+1],12+(j%7)*28,196-38*(j/7),14,0x292f41);
                break;
            case COOKBOOK:rect(0,0,210,297,0x84474a);type(@"Supper",17,207,42,0xffdfba,book);break;
            case POSTCARD:case PHOTO:case SKETCH:scenery(id);break;
            default:break;
        }
        CGContextRestoreGState(c);CGContextFlush(c);
    }
};
} // namespace jf
