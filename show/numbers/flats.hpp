#pragma once
// Painted scenery. Each piece is an ink-and-gouache drawing on one shared atlas. A drawing marked as a cutout is traced
// along its own silhouette and becomes a sheet of plywood with a sawn edge, so whoever paints it never touches geometry.
//
//   Studio art;                                   // the paint shop for one song
//   int horse=art.cut(700,520,[](Brush& b){...}); // width and height in atlas pixels, y up, origin bottom left
//   art.flat(g,horse,Frame{{0,0,-400}},1.6f);     // millimetres to a pixel, standing on its bottom centre
#include "stage.hpp"

namespace jf::numbers {
struct Brush {
    PrintShop& p;CGContextRef c;float w,h;
    static constexpr unsigned INK=0x2a1c1a;
    void tone(unsigned k,float a=1){V v=rgb(k);CGContextSetRGBFillColor(c,v.x,v.y,v.z,a);CGContextSetRGBStrokeColor(c,v.x,v.y,v.z,a);}
    void trace(const vector<Pair>& q,bool smooth,bool close){
        CGContextBeginPath(c);
        int n=int(q.size());
        if(!smooth){CGContextMoveToPoint(c,q[0].x,q[0].y);for(int i=1;i<n;i++)CGContextAddLineToPoint(c,q[i].x,q[i].y);if(close)CGContextClosePath(c);return;}
        auto at=[&](int i){return close?q[(i%n+n)%n]:q[std::clamp(i,0,n-1)];};
        CGContextMoveToPoint(c,q[0].x,q[0].y);
        for(int i=0;i<(close?n:n-1);i++){
            Pair a=at(i-1),b=at(i),d=at(i+1),e=at(i+2);
            CGContextAddCurveToPoint(c,b.x+(d.x-a.x)/6,b.y+(d.y-a.y)/6,d.x-(e.x-b.x)/6,d.y-(e.y-b.y)/6,d.x,d.y);
        }
        if(close)CGContextClosePath(c);
    }
    // A closed shape: gouache, a darker wash on the shadow side, then the ink line.
    void shape(const vector<Pair>& q,unsigned fill,bool smooth=false,float line=5,float shade=.16f){
        trace(q,smooth,true);tone(fill);CGContextFillPath(c);
        if(shade>0){
            float x0=1e9,x1=-1e9,y0=1e9,y1=-1e9;for(auto& a:q){x0=std::min(x0,float(a.x));x1=std::max(x1,float(a.x));y0=std::min(y0,float(a.y));y1=std::max(y1,float(a.y));}
            CGContextSaveGState(c);trace(q,smooth,true);CGContextClip(c);
            float s=std::max(x1-x0,y1-y0);
            tone(INK,shade);
            // Engraver's hatching, thicker towards the lower right.
            float gap=std::clamp(s*.028f,7.f,15.f);
            CGContextSetLineCap(c,kCGLineCapButt);
            for(float d=0;d<s*1.0f;d+=gap){
                float t=1-d/(s*1.0f);
                CGContextSetLineWidth(c,gap*.62f*t*t+.4f);
                CGContextBeginPath(c);CGContextMoveToPoint(c,x1-d-s*.32f,y0-4);CGContextAddLineToPoint(c,x1+4,y0+d+s*.32f);
                if(d<s*.68f){CGContextStrokePath(c);}else CGContextBeginPath(c);
            }
            CGContextRestoreGState(c);
        }
        if(line>0){trace(q,smooth,true);pen(line);CGContextStrokePath(c);}
    }
    void pen(float width,unsigned k=INK){tone(k);CGContextSetLineWidth(c,width);CGContextSetLineCap(c,kCGLineCapRound);CGContextSetLineJoin(c,kCGLineJoinRound);}
    void line(const vector<Pair>& q,float width=5,unsigned k=INK,bool smooth=false){trace(q,smooth,false);pen(width,k);CGContextStrokePath(c);}
    void box(float x,float y,float a,float b,unsigned fill,float line=5,float shade=.16f){shape({{x,y},{x+a,y},{x+a,y+b},{x,y+b}},fill,false,line,shade);}
    void disc(float x,float y,float r,unsigned fill,float line=5,float shade=.16f,float flat=1){
        vector<Pair> q;for(int i=0;i<36;i++){float a=i*tau/36;q.push_back({x+r*cosf(a),y+r*flat*sinf(a)});}
        shape(q,fill,true,line,shade);
    }
    void wheel(float x,float y,float r,unsigned rim,unsigned spoke,int n=12){
        disc(x,y,r,rim,5,.1f);disc(x,y,r*.82f,0xe9d8b4,4,.0f);
        for(int i=0;i<n;i++){float a=i*tau/n;line({{x,y},{x+r*.82f*cosf(a),y+r*.82f*sinf(a)}},r*.07f,spoke);}
        disc(x,y,r*.2f,rim,4,.1f);
    }
    // Every sign goes through here. JF_LANG=ja reads its words from words/ja.json (the English is the key) and paints them
    // in a face of the same weight; a word with no translation stops the render, so none is missed.
    static NSString* __strong& language(){static NSString* lang=getenv("JF_LANG")?@(getenv("JF_LANG")):@"en";return lang;}
    static NSString* say(NSString* s,NSString* __strong& font,float& size){
        NSString* lang=language();
        const NSRange note=[s rangeOfString:@"¦"];               // "SMART¦wheel": the note after ¦ only picks the translation
        if([lang isEqual:@"en"])return note.location==NSNotFound?s:[s substringToIndex:note.location];
        static NSMutableDictionary<NSString*,NSDictionary*>* books=[NSMutableDictionary new];
        NSDictionary* words=books[lang];
        if(!words)words=books[lang]=[&]{
            NSData* d=[NSData dataWithContentsOfFile:[NSString stringWithFormat:@"show/numbers/words/%@.json",lang]];
            NSDictionary* w=d?[NSJSONSerialization JSONObjectWithData:d options:0 error:nil]:nil;
            if(!w)throw std::runtime_error("no words for this language in show/numbers/words/");
            return w;
        }();
        if([s rangeOfCharacterFromSet:NSCharacterSet.letterCharacterSet].location==NSNotFound&&!words[s])return s; // numbers
        if(!words[s])throw std::runtime_error(std::string("not translated: ")+s.UTF8String);
        const bool sans=[font hasPrefix:@"Futura"]||[font hasPrefix:@"SignPainter"]||[font hasPrefix:@"Phosphate"];
        font=sans?([lang isEqual:@"ja"]?@"HiraginoSans-W8":@"PingFangSC-Semibold"):([lang isEqual:@"ja"]?@"ToppanBunkyuMidashiMinchoStdN-ExtraBold":@"STSongti-SC-Black");
        size*=1.03f;                                                  // these faces are drawn smaller and lighter in the same size
        return words[s];
    }
    // Every line of words and where it lies on the sheets, for `stage SHOW signs` (checks.hpp).
    struct Line {int page;float x,y,w,h;std::string said;};
    static vector<Line>& lines(){static vector<Line> l;return l;}
    static int& page(){static int p=-1;return p;}
    void text(NSString* s,float x,float y,float size,unsigned k,NSString* font=@"Superclarendon-Black",float room=0,int align=0){
        // align: 0 left, 1 centre
        s=say(s,font,size);
        auto f=CTFontCreateWithName((__bridge CFStringRef)font,size,nullptr);
        auto str=[[NSAttributedString alloc]initWithString:s attributes:@{(__bridge NSString*)kCTFontAttributeName:(__bridge id)f}];
        auto l=CTLineCreateWithAttributedString((__bridge CFAttributedStringRef)str);
        double len=CTLineGetTypographicBounds(l,nullptr,nullptr,nullptr);
        const CGRect ink=CTLineGetImageBounds(l,nullptr);CFRelease(l);CFRelease(f);
        const float squeeze=room>0&&len>room?float(room/len):1;len*=squeeze;
        if(page()>=0&&!CGRectIsEmpty(ink)){CGRect r=CGContextConvertRectToDeviceSpace(c,CGRectMake((align?x-float(len)/2:x)+ink.origin.x*squeeze,y+ink.origin.y,ink.size.width*squeeze,ink.size.height));lines().push_back({page(),float(r.origin.x),float(PrintShop::h-r.origin.y-r.size.height),float(r.size.width),float(r.size.height),s.UTF8String});}
        // Chinese and Japanese stand taller than English capitals. A translated line that would touch one already painted on
        // this sign is drawn smaller, about its own middle.
        if(![language() isEqual:@"en"]&&!CGRectIsEmpty(ink)){
            const float left=align?x-float(len)/2:x,mid=float(CGRectGetMidY(ink)),across=float(CGRectGetMidX(ink))*squeeze;
            auto covers=[&](float q){return CGContextConvertRectToDeviceSpace(c,CGRectInset(CGRectMake(left+across-ink.size.width*squeeze*q/2,y+mid-ink.size.height*q/2,ink.size.width*squeeze*q,ink.size.height*q),0,-size*.02f));};
            float q=1;
            auto touching=[&](float q){for(auto& [said,r]:inks)if(![said isEqual:s]&&CGRectIntersectsRect(r,covers(q)))return true;return false;};
            while(q>.70f&&touching(q))q-=.02f;
            if(q<1){
                if(getenv("JF_SIGNS"))fprintf(stderr,"%.2f %s\n",q,s.UTF8String);
                if(touching(q))q=.85f; // laid over the other on purpose
            }
            inks.push_back({s,covers(q)});
            if(q<1){
                y+=mid*(1-q);x+=align?0:across*(1-q);size*=q;len*=q;if(room>0)room*=q;
            }
        }
        p.type(s,align?x-len/2:x,y,size,k,font,room);
    }
    vector<std::pair<NSString*,CGRect>> inks; // what has been lettered on this sign
    void on(float x,float y,float scale,float angle,const std::function<void()>& draw){
        CGContextSaveGState(c);CGContextTranslateCTM(c,x,y);CGContextRotateCTM(c,angle);CGContextScaleCTM(c,scale,scale);draw();CGContextRestoreGState(c);
    }
    void mirror(float x,const std::function<void()>& draw){
        CGContextSaveGState(c);CGContextTranslateCTM(c,2*x,0);CGContextScaleCTM(c,-1,1);draw();CGContextRestoreGState(c);
    }
    void fade(float x,float y,float a,float b,unsigned low,unsigned high){
        V p=rgb(low),q=rgb(high);
        CGFloat k[8]={p.x,p.y,p.z,1,q.x,q.y,q.z,1};
        auto space=CGColorSpaceCreateDeviceRGB();auto g=CGGradientCreateWithColorComponents(space,k,nullptr,2);
        CGContextSaveGState(c);CGContextClipToRect(c,CGRectMake(x,y,a,b));
        CGContextDrawLinearGradient(c,g,CGPointMake(0,y),CGPointMake(0,y+b),0);
        CGContextRestoreGState(c);CGGradientRelease(g);CGColorSpaceRelease(space);
    }
};

inline vector<std::array<int,5>>& sawn(){static vector<std::array<int,5>> s;return s;} // where the cutouts lie on the sheets: page, x, y, w, h
struct Studio {
    static constexpr int PAGE=PrintShop::w,GAP=14;
    struct Piece {
        int layer,x,y,w,h;bool cutout;std::function<void(Brush&)> draw;
        vector<P> rim;vector<uint32_t> face;vector<vector<P>> loops;
    };
    vector<Piece> pieces;
    int layer=0,penX=GAP,penY=GAP,row=0;
    int place(int w,int h,bool cutout,std::function<void(Brush&)> draw){
        if(penX+w+GAP>PAGE){penX=GAP;penY+=row+GAP;row=0;}
        if(penY+h+GAP>PAGE){layer++;penX=penY=GAP;row=0;}
        if(w+2*GAP>PAGE||h+2*GAP>PAGE)throw std::runtime_error("A flat is larger than the atlas");
        pieces.push_back({layer,penX,penY,w,h,cutout,std::move(draw),{},{},{}});
        penX+=w+GAP;row=std::max(row,h);
        return int(pieces.size())-1;
    }
    int cut(int w,int h,std::function<void(Brush&)> draw){return place(w,h,true,std::move(draw));}
    int sheet(int w,int h,std::function<void(Brush&)> draw){return place(w,h,false,std::move(draw));}
    void paint(PrintShop& art,int page,int only=-1){
        for(int i=0;i<int(pieces.size());i++){
            auto& q=pieces[i];
            if(q.layer!=page||(only>=0&&i!=only))continue;
            CGContextSaveGState(art.c);
            CGContextClipToRect(art.c,CGRectMake(q.x-GAP*.5f,q.y-GAP*.5f,q.w+GAP,q.h+GAP));
            CGContextTranslateCTM(art.c,q.x,q.y);
            Brush b{art,art.c,float(q.w),float(q.h),{}};
            q.draw(b);
            CGContextRestoreGState(art.c);
        }
    }
    // Trace every cutout and hand the atlas to the renderer. Call once, when everything has been placed.
    void open(){
        for(int l=0;l<=layer;l++){
            PrintShop art;
            CGContextClearRect(art.c,CGRectMake(0,0,PAGE,PAGE));
            Brush::page()=l;paint(art,l);Brush::page()=-1;
            for(auto& q:pieces)if(q.cutout&&q.layer==l)saw(art,q);
        }
        auto& s=scenery();
        s.count=layer+1;
        for(auto& q:pieces)if(q.cutout)sawn().push_back({q.layer,q.x,q.y,q.w,q.h});
        s.paint=[this](PrintShop& art,int page){
            art.rect(0,0,PAGE,PAGE,0xd9b98a); // bare ply shows at every sawn margin
            paint(art,page);
        };
    }
    void saw(const PrintShop& art,Piece& q){
        constexpr int S=4,MARGIN=2; // one cell of the tracing grid, and how much ply is left round the paint
        int nx=q.w/S+2*MARGIN+4,ny=q.h/S+2*MARGIN+4;
        vector<uint8_t> raw(nx*ny),solid(nx*ny);
        auto alpha=[&](int px,int py){
            if(px<0||py<0||px>=q.w||py>=q.h)return 0;
            return int(art.data[(size_t(PAGE-1-(q.y+py))*PAGE+q.x+px)*4+3]);
        };
        for(int j=0;j<ny;j++)for(int i=0;i<nx;i++){
            int x=(i-MARGIN-2)*S,y=(j-MARGIN-2)*S,most=0;
            for(int b=0;b<S;b+=2)for(int a=0;a<S;a+=2)most=std::max(most,alpha(x+a,y+b));
            raw[j*nx+i]=most>90;
        }
        for(int j=0;j<ny;j++)for(int i=0;i<nx;i++){
            bool on=false;
            for(int b=-MARGIN;b<=MARGIN&&!on;b++)for(int a=-MARGIN;a<=MARGIN&&!on;a++){
                if(a*a+b*b>MARGIN*MARGIN+1)continue;
                int x=i+a,y=j+b;if(x>=0&&y>=0&&x<nx&&y<ny&&raw[y*nx+x])on=true;
            }
            solid[j*nx+i]=on&&i>0&&j>0&&i<nx-1&&j<ny-1;
        }
        // Walk the boundary between filled and empty cells, filled on the left.
        auto full=[&](int i,int j){return i>=0&&j>=0&&i<nx&&j<ny&&solid[j*nx+i];};
        std::map<std::pair<int,int>,vector<std::pair<int,int>>> next;
        for(int j=0;j<ny;j++)for(int i=0;i<nx;i++)if(full(i,j)){
            if(!full(i,j-1))next[{i,j}].push_back({i+1,j});
            if(!full(i+1,j))next[{i+1,j}].push_back({i+1,j+1});
            if(!full(i,j+1))next[{i+1,j+1}].push_back({i,j+1});
            if(!full(i-1,j))next[{i,j+1}].push_back({i,j});
        }
        vector<vector<P>> loops;
        while(!next.empty()){
            auto start=next.begin()->first,at=start;vector<P> loop;
            std::pair<int,int> from{start.first-1,start.second};
            while(true){
                auto it=next.find(at);if(it==next.end())break;
                auto& out=it->second;size_t pick=0;
                if(out.size()>1){ // two shapes touch at a corner: turn left, stay on this one
                    int dx=at.first-from.first,dy=at.second-from.second;
                    for(size_t k=0;k<out.size();k++){int ex=out[k].first-at.first,ey=out[k].second-at.second;if(dx*ey-dy*ex>0)pick=k;}
                }
                auto to=out[pick];out.erase(out.begin()+pick);if(out.empty())next.erase(it);
                loop.push_back(P{float((at.first-MARGIN-2)*S),float((at.second-MARGIN-2)*S)});
                from=at;at=to;if(at==start)break;
            }
            if(loop.size()>12)loops.push_back(loop);
        }
        auto area=[](const vector<P>& v){float a=0;for(size_t i=0;i<v.size();i++){P p=v[i],r=v[(i+1)%v.size()];a+=p.x*r.y-p.y*r.x;}return a*.5f;};
        vector<vector<P>> outer,holes;
        for(auto& l:loops){
            // Round the staircase, then drop points that lie on a line.
            for(int pass=0;pass<4;pass++){auto o=l;int n=int(l.size());for(int i=0;i<n;i++)l[i]=.25f*o[(i+n-1)%n]+.5f*o[i]+.25f*o[(i+1)%n];}
            vector<P> keep;simplify(l,1.1f,keep);
            float a=area(keep);
            if(keep.size()<3||fabsf(a)<380)continue;
            (a>0?outer:holes).push_back(keep);
        }
        q.loops=outer;for(auto& h:holes)q.loops.push_back(h);
        // Bridge each hole to the shape that contains it, then clip ears.
        for(auto& o:outer){
            vector<P> ring=o;
            vector<vector<P>> mine;
            for(auto& h:holes)if(inside(o,h[0]))mine.push_back(h);
            std::sort(mine.begin(),mine.end(),[](auto& a,auto& b){auto m=[](const vector<P>& v){float x=-1e9;for(P p:v)x=std::max(x,p.x);return x;};return m(a)>m(b);});
            for(auto& h:mine){
                int hi=0;for(int i=0;i<int(h.size());i++)if(h[i].x>h[hi].x)hi=i;
                P a=h[hi];int best=-1;float least=1e18;
                for(int i=0;i<int(ring.size());i++){
                    P b=ring[i];float d=simd_distance_squared(a,b);
                    if(d>=least)continue;
                    bool clear=true;
                    auto crosses=[&](P p,P r){auto side=[](P u,P v,P w){return (v.x-u.x)*(w.y-u.y)-(v.y-u.y)*(w.x-u.x);};
                        if(simd_equal(p,b)||simd_equal(r,b)||simd_equal(p,a)||simd_equal(r,a))return false;
                        return side(a,b,p)*side(a,b,r)<0&&side(p,r,a)*side(p,r,b)<0;};
                    for(size_t k=0;k<ring.size()&&clear;k++)clear=!crosses(ring[k],ring[(k+1)%ring.size()]);
                    for(size_t k=0;k<h.size()&&clear;k++)clear=!crosses(h[k],h[(k+1)%h.size()]);
                    if(clear){least=d;best=i;}
                }
                if(best<0)continue;
                vector<P> join(ring.begin(),ring.begin()+best+1);
                for(size_t k=0;k<=h.size();k++)join.push_back(h[(hi+k)%h.size()]);
                join.insert(join.end(),ring.begin()+best,ring.end());
                ring=join;
            }
            uint32_t base=uint32_t(q.rim.size());
            for(P p:ring)q.rim.push_back(p);
            for(auto i:ears(ring))q.face.push_back(base+i);
        }
    }
    static void simplify(const vector<P>& v,float tolerance,vector<P>& out){
        int n=int(v.size());vector<char> keep(n);keep[0]=keep[n/2]=1;
        std::function<void(int,int)> split=[&](int a,int b){
            float far=tolerance;int at=-1;P p=v[a],d=v[b%n]-p;float l=simd_length(d);
            for(int i=a+1;i<b;i++){P e=v[i]-p;float q=l>0?fabsf(e.x*d.y-e.y*d.x)/l:simd_length(e);if(q>far){far=q;at=i;}}
            if(at>0){keep[at]=1;split(a,at);split(at,b);}
        };
        split(0,n/2);split(n/2,n);
        for(int i=0;i<n;i++)if(keep[i])out.push_back(v[i]);
    }
    static bool inside(const vector<P>& v,P p){
        bool in=false;for(size_t i=0,j=v.size()-1;i<v.size();j=i++)if((v[i].y>p.y)!=(v[j].y>p.y)&&p.x<(v[j].x-v[i].x)*(p.y-v[i].y)/(v[j].y-v[i].y)+v[i].x)in=!in;return in;
    }
    static vector<uint32_t> ears(const vector<P>& v){
        vector<uint32_t> out,at(v.size());for(size_t i=0;i<v.size();i++)at[i]=uint32_t(i);
        auto turn=[](P a,P b,P c){return (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);};
        size_t i=0,stuck=0;
        while(at.size()>3){
            size_t n=at.size();uint32_t a=at[(i+n-1)%n],b=at[i%n],c=at[(i+1)%n];
            bool ear=turn(v[a],v[b],v[c])>(stuck>n?-1e-3f:1e-3f);
            if(ear&&stuck<=2*n)for(uint32_t k:at){
                P p=v[k];if(simd_equal(p,v[a])||simd_equal(p,v[b])||simd_equal(p,v[c]))continue;
                if(turn(v[a],v[b],p)>=0&&turn(v[b],v[c],p)>=0&&turn(v[c],v[a],p)>=0){ear=false;break;}
            }
            if(ear||stuck>3*n){out.insert(out.end(),{a,b,c});at.erase(at.begin()+(i%n));stuck=0;if(i>0)i--;}
            else{i++;stuck++;}
            if(i>=at.size())i=0;
        }
        out.insert(out.end(),{at[0],at[1],at[2]});return out;
    }

    Q uv(const Piece& q,P p)const{return Q{(q.x+p.x)/PAGE,(q.y+p.y)/PAGE,float(q.layer),0};}
    // Standing on its bottom centre, facing +z. mm: size of one atlas pixel.
    void flat(Mesh& g,int which,Frame at,float mm,float thick=16,V wash=V{1,1,1})const{
        const Piece& q=pieces[which];
        Scope s(g,at);
        if(!q.cutout){
            for(int face:{1,-1})g.patch(8,8,[&](float u,float t){P p{u*q.w,t*q.h};
                return Vertex(V{(p.x-q.w*.5f)*mm,p.y*mm,face*thick*.5f},face>0?Paint(wash,PRINT,.86f):Paint(0xb08a58,WOOD,.8f),face>0?uv(q,p):Q{p.x*mm,p.y*mm,0,0},Z*float(face));},false,float(face));
            return;
        }
        for(int face:{1,-1}){
            uint32_t base=uint32_t(g.v.size());
            for(P p:q.rim){
                Vertex v(V{(p.x-q.w*.5f)*mm,p.y*mm,face*thick*.5f},face>0?Paint(wash,PRINT,.86f):Paint(0xb08a58,WOOD,.8f),face>0?uv(q,p):Q{p.x*mm,p.y*mm,0,0},Z*float(face));
                v.p.xyz=g.f.at(v.p.xyz);v.n.xyz=g.f.normal(v.n.xyz);g.v.push_back(v);
            }
            for(size_t i=0;i<q.face.size();i+=3){
                uint32_t a=base+q.face[i],b=base+q.face[i+1],c=base+q.face[i+2];
                if(face<0)std::swap(b,c);
                g.tri.insert(g.tri.end(),{a,b,c});
            }
        }
        // The sawn edge, laminations and all.
        for(auto& l:q.loops){
            int n=int(l.size());uint32_t base=uint32_t(g.v.size());
            for(int i=0;i<=n;i++){
                P p=l[i%n],a=l[(i+n-1)%n],b=l[(i+1)%n];P d=simd_normalize(b-a);V nrm={d.y,-d.x,0};
                for(int k=0;k<4;k++){
                    float z=thick*(.5f-k/3.f);
                    Vertex v(V{(p.x-q.w*.5f)*mm,p.y*mm,z},Paint(rgb(k&1?0x9a7244:0xcda873),MATTE,.8f),Q{},nrm);
                    v.p.xyz=g.f.at(v.p.xyz);v.n.xyz=g.f.normal(v.n.xyz);g.v.push_back(v);
                }
            }
            for(int i=0;i<n;i++)for(int k=0;k<3;k++){uint32_t a=base+i*4+k;g.quad(a,a+4,a+5,a+1);}
        }
    }
    // A painted cloth or a card bent by `shape` (u,t in 0..1 to a point in space).
    template<class F> void cloth(Mesh& g,int which,int nu,int nv,F shape,V wash=V{1,1,1})const{
        const Piece& q=pieces[which];
        g.patch(nu,nv,[&](float u,float t){return Vertex(shape(u,t),Paint(wash,PRINT,.9f),uv(q,P{1.5f+u*(q.w-3),1.5f+t*(q.h-3)}));});
    }
};
} // namespace jf::numbers
