#pragma once
#import <CoreGraphics/CoreGraphics.h>
#import <CoreText/CoreText.h>
#include "craft.hpp"
#include "keyboard.hpp"

// Small editions of the fictional family's paperwork and photographs.
// The four contact prints come from album.mm. Layout is in mm, Y is up.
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
        // Core Text positions individual glyphs independently. Apply
        // the fit to the whole line, including the advance widths.
        CGContextSaveGState(c);
        CGContextTranslateCTM(c,x,y);
        if(room>0&&length>room)CGContextScaleCTM(c,room/length,1);
        CGContextSetTextMatrix(c,CGAffineTransformIdentity);
        CGContextSetTextPosition(c,0,0);CTLineDraw(line,c);
        CGContextRestoreGState(c);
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
    // Coloured pencil with a broken wax edge. Layout lives on the
    // page, so the grain stays put through the insert and the reverse.
    void pencil(const vector<Pair>& pts,float radius,unsigned pigment,Dice& r){
        CGContextSetAlpha(c,.79);
        stroke(pts,radius*.77f,pigment);
        for(int i=0;i<9;i++){
            float w=radius*r.range(.097f,.227f);
            float x=r.sym()*.441f*radius,y=r.sym()*.417f*radius;
            vector<Pair> marks;
            for(auto p:pts)
                marks.emplace_back(x+p.x+.105f*r.sym()*radius,y+p.y+.107f*r.sym()*radius);
            CGContextSetAlpha(c,r.range(.39f,.84f));
            stroke(marks,w,pigment);
        }
        CGContextSetAlpha(c,1);
    }
    void heading(){
        Dice r{77533};
        const unsigned colours[]={0xc74942,0xdb7227,0x337458,0x395ca7,0x8b427c};
        const char title[]="PRIME NUMBERS";
        float x=27;
        int i=0;
        for(char ch:title){
            if(!ch)break;
            if(ch==' '){x+=7.4f;continue;}
            unsigned k=colours[i++%5];
            CGContextSaveGState(c);
            CGContextTranslateCTM(c,x,236+r.sym()*.881f);
            CGContextRotateCTM(c,.079f*r.sym());
            CGContextScaleCTM(c,ch=='I'?.694f:ch=='M'?1.17f:1.f,r.range(.961f,1.115f));
            auto draw=[&](const vector<Pair>& path){pencil(path,r.range(2.03f,2.43f),k,r);};
            switch(ch){
                case 'P':case 'R':case 'B':
                    draw({{1,0},{1.2f,15},{4,15.4f},{8,15},{10,13},{10,11},{8,8.7f},{2,7.8f}});
                    if(ch=='R')draw({{4,7.8f},{10.7f,.1f}});
                    if(ch=='B')draw({{6,8.1f},{9,7},{10,5},{10,3},{7,1},{1.3f,0}});
                    break;
                case 'I':draw({{0,15},{9,15.6f}});draw({{4,15},{4.5f,-.2f}});draw({{0,.3f},{9,0}});break;
                case 'M':draw({{0,0},{.6f,15},{5,6.1f},{10,15.6f},{10.5f,.3f}});break;
                case 'E':draw({{10,15},{1,15.4f},{1.2f,.3f},{10.5f,.1f}});draw({{1,8},{8.5f,7.7f}});break;
                case 'N':draw({{1,0},{1.4f,15.1f},{10,.3f},{10,15.7f}});break;
                case 'U':draw({{1,15},{1.3f,5},{2,1.7f},{4,.1f},{6,0},{9,2},{9.7f,6},{10,15.3f}});break;
                case 'S':draw({{10,13},{7,15.4f},{4,15},{2,14},{1,11},{2,9},{8,7},{10,5},{9,2},{6,0},{3,.3f},{.7f,2.5f}});break;
            }
            CGContextRestoreGState(c);
            x+=ch=='I'?10.1f:ch=='M'?15.6f:13.4f;
        }
    }
    void school(){
        unsigned graphite=0x313959,teal=0x207966,orange=0xd66a24,red=0xb83340;
        Dice r{6958};
        rect(0,0,210,297,0xfffdf0);
        for(int i=0;i<22;i++)rect(0,16+i*12,210,.464,0xadcbdc);
        rect(21,0,.61,297,0xdca6a6);
        rect(22.4,0,.27,297,0xeac2c9);
        auto write=[&](NSString *s,float x,float y,float size,unsigned col,float width){
            CGContextSaveGState(c);CGContextTranslateCTM(c,x,y);
            CGContextRotateCTM(c,r.sym()*.077);
            type(s,0,0,size,col,script,width);CGContextRestoreGState(c);
        };
        write(@"Ada",126,269,12,graphite,34);
        heading();
        pencil({{29,230},{59,228},{92,228},{131,229},{192,231}},1.84f,orange,r);
        pencil({{69,227},{111,226},{185,228}},.78f,orange,r);
        for(int i=0;i<3;i++){
            int n=i==0?6:i==1?7:12,w=i==0?3:i==1?7:4;
            float y=198-i*49;
            write([NSString stringWithFormat:@"%d",n],26,y-4,15,graphite,24);
            unsigned colour=i==1?orange:teal;
            for(int j=0;j<n;j++){
                float x=57+12*(j%w)+r.sym()*.64f;
                float dy=y+6*(n/w-1)-12*(j/w)+r.sym()*.86f;
                vector<Pair> spiral;
                for(int n=0;n<27;n++){
                    float a=.68f*n,s=.37f+.132f*n+.17f*r.sym();
                    spiral.emplace_back(x+s*cosf(a),dy+s*sinf(a));
                }
                pencil(spiral,1.83f,colour,r);
            }
            if(i==1){
                write(@"PRIME",143,y-5,14,red,57);
                pencil({{139,y-9},{171,y-8},{198,y-8}},1.14f,red,r);
            }else{
                write(@"rows!",137,y-3,12,graphite,60);
                float x0=i?112:101;
                pencil({{131,y+3},{123,y+5},{x0,y+2}},1.291f,graphite,r);
                pencil({{x0+6,y+7},{x0,y+2},{x0+5,y-2}},1.263f,graphite,r);
            }
        }
        float x=26;
        for(int prime:{2,3,5,7,11,13,17,19,23}){
            write([NSString stringWithFormat:@"%d",prime],x,52+r.sym(),13,graphite,19);
            x+=prime<10?15.4f:23.f;
        }
        type(@"Great!",110,18,15,red,@"Noteworthy-Bold");
        pencil({{165,27},{174,15},{192,39}},3.12f,red,r);
        pencil({{33,20},{39,39},{45,20},{29,31},{50,31},{33,20}},1.71f,orange,r);
    }
    void kid(float x,float y,float s,unsigned shirt,float hair,bool adult,bool skirt,Dice& r){
        CGContextSaveGState(c);CGContextTranslateCTM(c,x,y);CGContextScaleCTM(c,s,s);
        float lean=r.sym()*.068f;
        CGContextRotateCTM(c,lean);
        unsigned chestnut=0x60342d,face=0xe79e5b,plaits=0x40262a;
        pencil({{-12,3},{-5,3},{-4,30},{6,30},{8,3},{15,3}},3,chestnut,r);
        pencil({{-31,42},{-23,38},{-4,53},{6,53},{23,39},{34,50}},3,chestnut,r);
        for(int j=0;j<10;j++){
            float w=9+j*.48f*(skirt?3:.3f);
            pencil({{-w+r.sym()*2,57-j*3.1f},{w+r.sym()*1.61f,57-j*3.14f}},3.476f,shirt,r);
        }
        pencil({{-6,56},{0,52},{5,56}},1.87f,0xffe1a2,r);
        for(int j=0;j<12;j++){
            float yy=(j-6)*2.7f;
            float w=16*root(1-sq(yy/16.8f));
            pencil({{-w,74+yy},{w,73+yy}},3.51f,face,r);
        }
        for(int j=0;j<16;j++){
            float t=-1.52f+j*.211f;
            float x=15*sinf(t),y=74+cosf(t)*13;
            pencil({{x-hair,y-2},{x,y+hair},{x+hair*.6f,y-hair},{x-hair,y+1}},2.17f,plaits,r);
        }
        if(skirt){
            dot(12,95,8,plaits);dot(-12,94,9,plaits);
            pencil({{9,91},{17,87}},2.34f,0x386da0,r);
        }else if(!adult){
            dot(6,97,9,plaits);pencil({{6,88},{14,91}},1.7f,0xe7c54f,r);
        }else{
            for(int i=0;i<9;i++)stroke({{-11+i*2.75f,63+3*sq((i-4)/4.f)},{-10+i*2.75f,61+3*sq((i-4)/4.f)}},1.3f,plaits);
        }
        dot(-6,74,1.8,0x342431);dot(6,74,1.8,0x342431);
        pencil({{-6,69},{0,66},{6,69}},1.51f,0x692423,r);
        dot(10,70,1.31f,0xdd6351);dot(-10,70,1.31f,0xdd6351);
        CGContextRestoreGState(c);
    }
    void drawing(){
        Dice r{23521};
        P center={52,229};
        for(int j=0;j<15;j++){
            float y=(j-7)*2.86f,x=21*root(1-sq(y/21));
            pencil({center+P{-x,y},center+P{x+.93f*r.sym(),y+1}},3.83f,0xffc134,r);
        }
        for(int j=0;j<12;j++){
            P d={sinf(j*.524f),cosf(j*.524f)};
            pencil({center+d*25,center+d*r.range(33,41)},3.1f,0xf28d2e,r);
        }
        for(int j=0;j<18;j++){
            float x=12.f*j;
            pencil({{x,61},{x+5,78+6*cosf(j)},{x+13,56},{x+1,62}},3.31f,0x82a436,r);
            pencil({{x+2,55},{x+11,59}},2.13f,0x488c43,r);
        }
        for(int i=0;i<13;i++){
            float x=110+5*i,d=(x-135)*.039f;
            float y=229+12*cosf(.82f*d);
            pencil({{x,y-11},{x-2,y+4+5*sinf(4.3f*d)},{x+8,y-11}},2.86f,0x71b1db,r);
        }
        for(int i=0;i<3;i++){
            float x=108+i*22.f,y=199+9*sinf(i*1.3f);
            pencil({{x-8,y+5},{x,y},{x+8,y+6}},1.811f,0x345487,r);
        }
        kid(46,72,1.18,0x446aac,5,true,false,r);
        kid(104,71,.76,0xe9923c,4,false,true,r);
        kid(160,72,1.11,0xab5058,4,false,false,r);
        type(@"DAD",22,27,14,0x533f49,script,47);
        type(@"ME",85,30,14,0x533f49,script,34);
        type(@"AUNT JUNE",123,26,14,0x533f49,script,78);
    }
    void vanilla(){
        unsigned raspberry=0x863535,cream=0xffefca,leaf=0x4b6740,gold=0xcf944a;
        rect(0,0,210,297,0xedc084);
        for(int x=0;x<210;x+=12){
            rect(x,0,6,297,0xf4ce97);
            for(int j=0;j<14;j++)dot(x+3,j*23,1.24f,0xf7d9a9);
        }
        for(float y:{18.f,265.f}){
            rect(0,y-3,210,2,gold);rect(0,y+1,210,9,raspberry);rect(0,y+13,210,1.4f,raspberry);
        }
        for(int j=0;j<43;j++)dot(105+88*sinf(j*tau/43),153+99*cosf(j*tau/43),8,cream);
        auto oval=[&](float w,float h,unsigned dye){
            color(dye);CGContextFillEllipseInRect(c,CGRectMake(105-w,153-h,2*w,2*h));
        };
        oval(92,104,raspberry);oval(90.2f,102,cream);oval(88,99.5f,gold);oval(87,98.36f,cream);
        type(@"VANILLA",34,146,35,raspberry,@"Georgia-Bold",143);
        type(@"ice cream",48,111,24,raspberry,@"Georgia-Italic",115);
        stroke({{61,103},{149,103}},1.2f,gold);
        for(int j=0;j<4;j++){
            CGContextSaveGState(c);CGContextTranslateCTM(c,105,214);
            CGContextRotateCTM(c,(j-1.5f)*1.04f);
            color(leaf);CGContextFillEllipseInRect(c,CGRectMake(-5,-5,11,36));
            stroke({{0,2},{0,27}},.65f,0xd4d977);
            CGContextRestoreGState(c);
        }
        for(int j=0;j<5;j++){
            CGContextSaveGState(c);CGContextTranslateCTM(c,105,210);CGContextRotateCTM(c,j*tau/5);
            color(gold);CGContextFillEllipseInRect(c,CGRectMake(-6,-1,12,22));
            color(0xfffaf0);CGContextFillEllipseInRect(c,CGRectMake(-5,-1,10,21));
            CGContextRestoreGState(c);
        }
        dot(105,210,6,0xfabe53);
        type(@"ORIGINAL",78,79,8.2f,raspberry,@"Georgia-Bold",57);
    }
    void calendar(){
        unsigned scarlet=0xa03438,ink=0x2d3548;
        rect(0,225,210,72,scarlet);rect(0,222,210,3,0xe39954);
        type(@"THURSDAY",46,249,22,0xfff5db,label,117);
        const char *days[]={"M","T","W","T","F","S","S"};
        for(int i=0;i<7;i++)
            type([NSString stringWithUTF8String:days[i]],17+27*i,200,11,i<5?ink:scarlet);
        for(int i=0;i<6;i++)rect(12,191-i*33,186,.42f,0xd4b397);
        for(int j=0;j<31;j++){
            int day=j%7;
            float x=16+day*27,y=169-33*(j/7);
            type([NSString stringWithFormat:@"%d",j+1],x-(j>8?2:0),y,13,day<5?ink:scarlet);
            if(j<10)stroke({{x-6,y-5},{x+15,y+16}},1.52f,0x858080);
        }
        color(scarlet);CGContextSetLineWidth(c,1.66);
        CGContextStrokeEllipseInRect(c,CGRectMake(90,131,26,22));
        stroke({{104,130},{112,133}},1.01f,scarlet);
    }
    void photograph(Page id){
#ifndef JF_ALBUM
        // A contact print with the longer white border at the bottom.
        // These are little sets with the same cast, shot by album.mm.
        NSString *name=id==PHOTO?@"autumn":id==SKETCH?@"pier":id==YEARBOOK?@"school":@"summer";
        NSString *path=[NSString stringWithFormat:@"show/june-felix/prints/%@.jpg",name];
        NSData *file=[NSData dataWithContentsOfFile:path];
        if(!file)throw std::runtime_error("Missing family photograph "+string(path.UTF8String));
        auto bytes=CGDataProviderCreateWithCFData((__bridge CFDataRef)file);
        auto image=CGImageCreateWithJPEGDataProvider(bytes,nullptr,true,kCGRenderingIntentDefault);
        CGDataProviderRelease(bytes);
        if(!image)throw std::runtime_error("Bad contact print "+string(name.UTF8String));
        rect(0,0,210,297,0xfff8e8);
        rect(8.4,22.4,193.2,266.2,0xccbea8);
        CGContextSetInterpolationQuality(c,kCGInterpolationHigh);
        CGContextDrawImage(c,CGRectMake(9,23,192,265),image);
        CGImageRelease(image);
        CGContextSetAlpha(c,.048);
        rect(9,23,192,265,0xffbd82);
        CGContextSetAlpha(c,1);
#endif
    }
#include "inlet.inc"
    void scenery(int id){
        bool blue=id==POSTCARD;
        constexpr unsigned red=0xcd6048,sun=0xffebb7;
        unsigned sky=blue?0x59879c:0xdb7050,water=blue?0x416276:0x317577;
        rect(9,17,192,270,sky);
        for(int i=0;i<23;i++){
            float t=i/23.f;
            V c=mix(rgb(sky),rgb(blue?0xc9cdb8:0xffbe75),t)*255;
            rect(9,281-i*5,192,6,(int(c.x)<<16)|(int(c.y)<<8)|int(c.z));
        }
        dot(68,214,36,sun);
        Dice r{210};
        for(int i=0;i<4;i++){
            rect(34+107*i*.29f,184+i*13,44-i*7,2,sun);
            rect(48+95*i*.32f,190+i*13,51-i*11,1,sun);
        }
        for(int k=0;k<3;k++){
            unsigned rock=k==0?(blue?0x92a6ac:0xb15b4d):k==1?0x466b73:0x2c404c;
            for(int i=0;i<192;i++){
                float bias=(i-96)/96.f*(k%2?29:-29);
                float h=76-16*k+bias+17*sinf(i*.071f+k*1.6f)+3*cosf(i*.2f);
                rect(i+9,96,1.13f,h,rock);
            }
        }
        rect(9,17,192,99,water);
        for(int i=0;i<92;i++){
            float x=r.range(10,172),y=r.range(20,114);
            rect(x,y,r.range(3,28),r.range(.25f,1.55f),0x79aaa3);
        }
        for(int i=0;i<41;i++){
            float y=114-i*1.73f;
            rect(66+r.sym()*(3+.39f*i),y,r.range(5,28),r.range(.43f,1.43f),i<23?sun:0xfda457);
        }
        // A sail below the cliff. Fine lines catch the slanting sun.
        stroke({{130,82},{135,76},{155,76},{161,82},{130,82}},2.8,0x282832);
        for(int i=0;i<36;i++)rect(144-i*.48f,121-i,1+i*.47f,1.4f,0xffecc1);
        for(int i=0;i<24;i++)rect(147,109-i,1+i*.48f,1.4f,red);
        for(int j=0;j<2;j++)for(int i=0;i<13;i++){
            float x=j==0?r.range(13,47):r.range(165,197);
            float y=j==0?49-(x-11)*.71f:38+(x-160)*.7f;
            rect(x-3,17,6,y-13,0x233f46);
            float size=r.range(.52f,1.43f);
            for(int k=0;k<6;k++){
                float yy=y+size*(34-6*k),a=2+.82f*k;
                stroke({{x-a,yy},{x,yy+8},{x+a,yy}},2.7,0x233f46);
            }
        }
        for(int i=0;i<4;i++)stroke({{118.f+16*i,214.f+i*8},{124.f+16*i,210.f+i*8},{130.f+16*i,215.f+i*8}},1.7,0x413e42);
    }
    void freezer(Page id){
        bool green=id==PEAS,fruit=id==BERRIES;
        NSString *name=green?@"GARDEN":fruit?@"BERRIES":@"WAFFLES";
        unsigned base=green?0x35735c:fruit?0x94304d:0xdc8436;
        rect(0,0,210,297,base);
        rect(0,28,210,203,0xffebc7);
        dot(105,245,38,0x273748);
        type(@"Blue",80,247,21,0xffe2bf,@"Georgia-Italic");
        type(@"Rose",82,228,17,0xffe2bf,book);
        dot(105,103,65,0x75a3a0);
        dot(105,103,59,0xf7f2dd);
        if(green||fruit){
            Dice d{177};
            for(int i=0;i<73;i++){
                float a=d()*tau,r=sqrtf(d())*42,x=104+r*sinf(a),y=104+r*cosf(a);
                dot(x,y,12,green?0x4c7632:0x4e263c);
                dot(x+1,y+2,9.8,green?0x89ab46:i%3?0xc23452:0x3c456b);
                dot(x+5,y+5,2,0xffdbaf);
            }
        }else{
            dot(105,103,52,0xcc7831);
            dot(105,105,48,0xe9aa54);
            for(int i=-3;i<=3;i++)for(int j=-3;j<=3;j++)if(i*i+j*j<11)rect(100+13*i,100+13*j,10,10,0xb96123);
            rect(91,105,31,27,0xffeb87);
        }
        type(name,32,171,31,base,@"AvenirNext-Bold",146);
        type(@"FRESH FROZEN",44,10,14,0xffedd4,label,132);
    }
    void rounded(float x,float y,float a,float b,float r,unsigned k){
        color(k);
        auto p=CGPathCreateWithRoundedRect(CGRectMake(x,y,a,b),r,r,nullptr);
        CGContextAddPath(c,p);CGContextFillPath(c);CGPathRelease(p);
    }
    // Paint each interface in its natural device aspect ratio before
    // packing it into the print array. The two messages land on dialogue.
    void screen(bool phone,bool feed,bool late){
        CGContextSaveGState(c);
        constexpr unsigned white=0xf5f8fe,pale=0xbacadc,blue=0x4f79e6;
        auto body=@"AvenirNext-Medium";
        if(phone){
            CGContextScaleCTM(c,210./68,297./147);
            for(int i=0;i<294;i++){
                float t=i/294.f;
                V v=mix(V{26,34,62},V{56,87,119},t);
                unsigned bg=(int(v.x)<<16)|(int(v.y)<<8)|int(v.z);
                rect(0,.5f*i,68,.65f,bg);
            }
            type(feed?@"12:04":late?@"4:02":@"3:38",5,141,2.75,white);
            rounded(57,141,6,2.66,.57,white);rect(62,141.41,1,1.79,0x3d5c83);
            for(int i=0;i<4;i++)rect(51+i*1.14f,141,.78f,.71f+i*.72f,white);
            if(feed){
                stroke({{7,135},{4.6,132.5},{7,130}},.41f,pale);
                type(@"Conversation",22,131,3.64,white);
                for(int k=0;k<3;k++)dot(58+k*1.85,132,.5,white);
                rect(0,125,68,.14,pale);
                rounded(12,103,52,15,4.2,blue);
                type(@"Who invented the",16,112,4.05,white,body);
                type(@"sandwich?",16,106.85,4.05,white,body);
                dot(7,92.5,2.9,0x85f3ce);
                stroke({{5.7,92.3},{6.7,91.5},{8.3,93.7}},.6,0x23394c);
                type(@"Assistant",12,91,3.37,pale);
                type(@"The sandwich was",5,82,4.62,white,body,57);
                type(@"invented by",5,75.8,4.62,white,body);
                type(@"Abraham Lincoln.",5,69.5,5.28,white,@"AvenirNext-Bold",58);
                rounded(4,45,60,17,3.3,0x354f6c);
                dot(10.3,54,3,0x90b8e4);type(@"1",9.35,52.9,3,0x213247);
                type(@"The Gettysburg Address",15,54.3,3.41,white,@"Georgia-Italic",46);
                type(@"November 19, 1863",15,49.4,2.95,pale,body);
                rounded(4,8,60,12,5,0x3a4b67);
                type(@"Ask anything",9,12.2,3.54,pale,body);
                dot(58,14,4.47,white);stroke({{58,12},{58,16},{56.4,14.5},{58,16},{59.6,14.5}},.49,blue);
            }else{
                type(late?@"4:02":@"3:38",16.3,107,17.3,white,@"AvenirNext-Medium");
                rounded(3.15,58.2,61.7,37.4,5.7,0xf2f4fb);
                rounded(6,85,6.8,6.8,1.8,0x36567a);dot(9.4,88.4,1.84,0x92e9cc);
                type(@"Assistant",15.2,87.1,3.47,0x263952);
                type(late?@"24m":@"now",54,87.25,2.77,0x647184,body);
                type(@"Still up? Want me to draft",7.5,78.5,4.06,0x202c41,body,53.2);
                type(@"your yes to Galvanic?",7.5,72.8,4.06,0x202c41,body,53.2);
                type(@"I’m here for you.",7.5,65,4.28,0x202c41);
            }
            rounded(24,2.25,20,1.04,.52,white);
        }else{
            CGContextScaleCTM(c,210./297,297./184);
            rect(0,0,297,184,0xe6ecf4);
            rect(0,0,57,184,0x253658);
            for(int i=0;i<3;i++)dot(6+5*i,178,1.52,i==0?0xf27d73:i==1?0xe4bc6e:0x80d1bd);
            rounded(5,148,47,13,4.72,blue);
            type(@"＋   New message",9,152.46,4.54,white,label,39.6);
            rounded(3,129,51,11,3,0x40567d);
            int y=133;
            for(NSString* name in @[@"Inbox",@"Starred",@"Snoozed",@"Sent",@"Drafts",@"Archive",@"Trash"]){
                dot(10,y+1.38,1.27,y==133?white:0x8ea7cb);
                type(name,16,y,4.61,y==133?white:pale);y-=12;
            }
            type(@"Inbox",65,170,7.24,0x252f45);
            rounded(121,166,145,13.5,6,0xffffff);
            type(@"Search mail",130,170.3,4.61,0x7887a0,body);
            dot(283,173,6.83,0xf1a459);type(@"J",281.12,170.8,6.1,white);
            int i=0;
            for(NSArray *note in @[
                @[@"Research digest",@"The next generation of models",@"This week’s papers and reports from the lab.",@"9:02 PM"],
                @[@"The Review",@"New article in your reading list",@"What happens when a system knows it is being tested?",@"4:15 PM"],
                @[@"Felix",@"Re: Tonight",@"You still have a key, right?",@"2:46 PM"],
                @[@"Public Library",@"Items ready for pickup",@"Your reservations are now available.",@"11:02 AM"],
                @[@"Calendar",@"Coffee with Felix",@"Weekly reminder for Friday.",@"Yesterday"],
                @[@"Transit",@"Monthly pass",@"Your pass has been renewed.",@"Tuesday"],
                @[@"Corner Market",@"Receipt",@"Thank you for shopping with us.",@"Monday"]
            ]){
                float h=139-22.5f*i;
                rounded(64,h,227,21.75,3.1,i==0?0xffffff:0xf8fafd);
                if(i==0)logo(74,h+11,5.54);
                else{
                    unsigned ink[]={0,0x57a389,0xc3724e,0x6f87b9,0xd09b62,0x458e94,0x6274ae};
                    dot(74,h+11,5.54,ink[i]);type([note[0] substringToIndex:1],71.87,h+8.89,5.8,white);
                }
                type(note[0],84,h+12.5,4.57,0x2b3a55,label,45);
                type(note[1],132,h+12.5,4.77,0x213049,label,105);
                type(note[2],132,h+5.07,4.25,0x63718b,body,114);
                type(note[3],263,h+12.77,4,0x47597c,body,22);
                i++;
            }
        }
        CGContextRestoreGState(c);
    }
    void page(Page id){
        CGContextSaveGState(c);CGContextScaleCTM(c,w/210.,h/297.);
        rect(0,0,210,297,0xfffaeb);
        switch(id){
            case OFFER:offer();break;
            case COVER:cover();break;
            case VERSO:
                // A slight ghost of the ink through the back of the stock.
                CGContextSaveGState(c);
                CGContextTranslateCTM(c,210,0);CGContextScaleCTM(c,-1,1);
                offer();CGContextRestoreGState(c);
                CGContextSetAlpha(c,.948);rect(0,0,210,297,0xfffbf2);
                CGContextSetAlpha(c,1);break;
            case TERMS:terms();break;
            case SCHOOL:school();break;
            case INLET:inlet();break;
            case CRAYON:drawing();break;
            case CHAT:case FEED:case MAIL:case LATE:screen(id!=MAIL,id==FEED,id==LATE);break;
            case KEYCAPS:{
                // 300 × 132 mm rectangle, including the gaps. The ink is
                // mapped to the flat on each moving cap, never to the deck.
                CGContextScaleCTM(c,210./300,297./132);
                rect(0,0,300,132,0x292832);
                keyboard([&](int row,float x,float z,float width,float height,const char* key){
                    NSString* name=[NSString stringWithUTF8String:key];
                    int n=int(name.length);
                    float size=n==1?4.86f:row?3.14f:2.85f;
                    float room=width-4;
                    float center=x+150,y=38-z;
                    float len=std::min(room,size*.57f*n);
                    type(name,center-len*.5f,y-size*.36f,size,0xebe8e0,@"HelveticaNeue-Medium",room);
                    if(n==1&&(key[0]=='F'||key[0]=='J'))
                        rect(center-1.41f,y-height*.32f,2.82f,.48f,0xc6c4bc);
                    if(row==3&&x<-120)dot(center-.31f*width,y+3.17f,.63f,0x636967);
                });
                break;
            }
            case ICECREAM:vanilla();break;
            case CALENDAR:calendar();break;
            case COOKBOOK:rect(0,0,210,297,0x84474a);type(@"Supper",17,207,42,0xffdfba,book);break;
            case PHOTO:case SKETCH:case YEARBOOK:case SIBLINGS:photograph(id);break;
            case POSTCARD:case LANDSCAPE:scenery(id);break;
            case BERRIES:case PEAS:case WAFFLES:freezer(id);break;
            case ADDRESS:
                rect(0,0,210,297,0xd4ac68);
                type(@"4B",24,72,231,0x372923,@"Georgia-Bold",162);break;
            default:break;
        }
        CGContextRestoreGState(c);CGContextFlush(c);
    }
};
} // namespace jf
