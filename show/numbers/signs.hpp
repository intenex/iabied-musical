#pragma once
// Sign-writing shared by the staged songs: type fitted to its room, stars, rounded cards and lit signs.
#include "flats.hpp"

namespace jf::numbers {
struct Signs:Studio {
    int white=-1; // a plain white patch: lamps are lit from it (Show::white)
    static NSString* heavy(){return @"Futura-CondensedExtraBold";}
    static NSString* medium(){return @"Futura-Medium";}
    static NSString* script(){return @"SignPainter-HouseScript";}
    static NSString* deco(){return @"Phosphate-Solid";}
    static NSString* inlay(){return @"Phosphate-Inline";}

    static void star(Brush& b,float x,float y,float R,float r,int n,unsigned fill,float turn_=0,float line=0){
        vector<Pair> q;for(int i=0;i<2*n;i++){float a=i*pi/n+turn_,k=i&1?r:R;q.push_back({x+k*sinf(a),y+k*cosf(a)});}
        b.shape(q,fill,false,line,0);
    }
    // The four-point "atomic" sparkle of the 1960s.
    static void sparkle(Brush& b,float x,float y,float R,unsigned fill){
        vector<Pair> q;for(int i=0;i<16;i++){float a=i*pi/8,k=i%4==0?R*(i%8==0?1.f:.74f):i%2==0?R*.30f:R*.12f;q.push_back({x+k*sinf(a),y+k*cosf(a)});}
        b.shape(q,fill,false,0,0);
    }
    static void rounded(Brush& b,float x,float y,float a,float h,float r,unsigned fill,float line=0,unsigned pen=0x1d1a22){
        auto path=CGPathCreateWithRoundedRect(CGRectMake(x,y,a,h),r,r,nullptr);
        b.tone(fill);CGContextAddPath(b.c,path);CGContextFillPath(b.c);
        if(line>0){b.pen(line,pen);CGContextAddPath(b.c,path);CGContextStrokePath(b.c);}
        CGPathRelease(path);
    }
    static float wide(NSString* s,NSString* font,float size){
        auto f=CTFontCreateWithName((__bridge CFStringRef)font,size,nullptr);
        auto str=[[NSAttributedString alloc]initWithString:s attributes:@{(__bridge NSString*)kCTFontAttributeName:(__bridge id)f}];
        auto l=CTLineCreateWithAttributedString((__bridge CFAttributedStringRef)str);
        double len=CTLineGetTypographicBounds(l,nullptr,nullptr,nullptr);CFRelease(l);CFRelease(f);return float(len);
    }
    // A line of type in the middle of `room`, as large as fits up to `size`.
    static void set(Brush& b,NSString* s,float x,float y,float size,unsigned k,float room,NSString* font=nil){
        if(!font)font=heavy();
        NSString* f=font;float z=size;NSString* said=Brush::say(s,f,z);
        float w=wide(said,f,z);if(w>room)size*=room/w;
        b.text(s,x,y,size,k,font,0,1);
    }
    // Letters cut from one sheet of card: a thick backing in one colour, the letters on it, a drop of shadow.
    int letters(NSString* s,int w,int h,float size,unsigned ink,unsigned back,NSString* face=nil){
        return cut(w,h,[=](Brush& b){
            NSString* f=face?face:heavy();float z=size;NSString* said=Brush::say(s,f,z);float wd=wide(said,f,z);if(wd>w-90)z*=(w-90)/wd;
            const float x=(w-std::min(wd,w-90.f))*.5f,y=h*.5f-z*.36f;
            for(int pass=0;pass<2;pass++){
                auto font=CTFontCreateWithName((__bridge CFStringRef)f,z,nullptr);
                auto str=[[NSAttributedString alloc]initWithString:said attributes:@{(__bridge NSString*)kCTFontAttributeName:(__bridge id)font,(__bridge NSString*)kCTForegroundColorFromContextAttributeName:@YES}];
                auto line=CTLineCreateWithAttributedString((__bridge CFAttributedStringRef)str);
                CGContextSaveGState(b.c);b.tone(pass?ink:back);
                CGContextSetTextDrawingMode(b.c,pass?kCGTextFill:kCGTextFillStroke);CGContextSetLineWidth(b.c,pass?0:z*.24f);CGContextSetLineJoin(b.c,kCGLineJoinRound);
                CGContextSetTextMatrix(b.c,CGAffineTransformIdentity);CGContextSetTextPosition(b.c,x,y);CTLineDraw(line,b.c);
                CGContextRestoreGState(b.c);CFRelease(line);CFRelease(font);
            }
        });
    }
    Q blank_()const{const Piece& q=pieces[white];return {(q.x+24.f)/PAGE,(q.y+24.f)/PAGE,float(q.layer),1};}
    // The same flat as a lit sign: a light box with its own glow.
    void glow(Mesh& g,int which,Frame at,float mm,float bright,float thick=60,unsigned shell=0x24222a)const{
        const Piece& q=pieces[which];Scope s(g,at);
        g.patch(2,2,[&](float u,float v){return Vertex(V{(u-.5f)*q.w*mm,v*q.h*mm,thick*.5f},Paint(V{1,1,1},DISPLAY,.5f),Q{(q.x+2+u*(q.w-4))/PAGE,(q.y+2+v*(q.h-4))/PAGE,float(q.layer),bright},Z);});
        Craft(g).box({0,q.h*mm*.5f,-thick*.5f},{q.w*mm+26,q.h*mm+26,thick*1.96f},8,Paint(shell,ENAMEL,.4f));
    }
    // A drawing that shines by itself with nothing round it: magic-lantern slides, stars, water at night.
    void shine(Mesh& g,int which,Frame at,float mm,float bright,V hue={1,1,1})const{
        const Piece& q=pieces[which];Scope s(g,at);
        if(!q.cutout){g.patch(2,2,[&](float u,float v){return Vertex(V{(u-.5f)*q.w*mm,v*q.h*mm,0},Paint(hue,DISPLAY,.5f),Q{(q.x+2+u*(q.w-4))/PAGE,(q.y+2+v*(q.h-4))/PAGE,float(q.layer),bright},Z);});return;}
        uint32_t base=uint32_t(g.v.size());
        for(P p:q.rim){
            Q w=uv(q,p);w.w=bright;Vertex v(V{(p.x-q.w*.5f)*mm,p.y*mm,0},Paint(hue,DISPLAY,.5f),w,Z);
            v.p.xyz=g.f.at(v.p.xyz);v.n.xyz=g.f.normal(v.n.xyz);g.v.push_back(v);
        }
        for(uint32_t i:q.face)g.tri.push_back(base+i);
    }
};
} // namespace jf::numbers
