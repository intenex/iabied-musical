#pragma once
#include "properties.hpp"
#include "city.hpp"
#include "window.hpp"
#include "satchel.hpp"
#include "dressing.hpp"
#include "parlour.hpp"
#include "listening.hpp"
#include "fittings.hpp"

namespace jf {
struct Interior : Craft {
    using Craft::Craft;
    // Boundaries for installing the window in the deeper street set.
    // Keeping these indices separate from vertices preserves atlas IDs.
    struct WindowParts {
        size_t wall=0,skirt=0,board=0,ledge=0,appliance=0,end=0;
        size_t pots[4]{};
    } mount;
    Paint plaster{0x67727b,WALL},blue{0x42596c,WALL},mint{0x527f74,GLAZE,.424},
          putty{0xe7d9c6,GLAZE,.425},
          floor{0xb78057,WOOD,.46},terracotta{0xb0573b,GLAZE,.467},dusk{0x373d4c,WALL};
    void panel(V p,float w,float h,float trim,Paint wood){
        box(p,{w,h,29},4,wood);
        for(float s:{-1.f,1.f}){
            box(p+V{0,(h-trim)*.5f*s,17},{w,trim,11},3,wood);
            box(p+V{(w-trim)*.5f*s,0,17},{trim,h-2*trim,11},3,wood);
        }
    }
    void handle(V p,bool vertical,float size=138){
        Fittings(g).handles(p,vertical,size);
    }
    void cupboard(V p,float w,float h,bool upper=false){
        int n=std::max(2,int(roundf(w/371)));float dx=w/n;
        float depth=upper?360:573;
        box(p-Z*depth*.5f,{w,h,depth},3,sage.tint(.58));
        for(int i=0;i<n;i++){
            V center=p+X*((i-(n-1)*.5f)*dx)+Z*14;
            panel(center,dx-5,h-4,46,mint);
            handle(center+V{(i%2?-1:1)*(dx*.5f-25),(h*.5f-106)*(upper?-1:1),19},true);
        }
    }
    void herbJar(V p,float r,float h,Paint m){
        cylinder(p,r,h,m,22,r*.15f);band(p+Y*(h-3),r,2,m,20,6);
        cylinder(p+Y*h,r*.98f,19,honey,24,4);
        cylinder(p+Y*(h+17),r*.25f,12,oak,16,4);
    }
    void bottle(V p,float r,float h,Paint m){
        Frame f{p,X*r,Y*h,Z*r};Scope s(g,f);
        spin({},{{0,0},{.85f,0},{1,.022f},{1,.61f},{.94f,.65f},{.46f,.73f},{.33f,.77f},{.33f,.91f},{.39f,.91f},{.39f,.94f},{0,.94f}},m,18);
        cylinder({0,.938f,0},.37f,.062f,brass,14,.01f);
    }
    void tools(V p){
        cylinder(p,68,162,putty,24,9);
        band(p+Y*154,65,6,teal);
        cylinder(p+Y*161,56,2,walnut,20,.4f);
        for(int i=0;i<5;i++){
            float a=i*2.4f;
            V d={sinf(a),0,cosf(a)},base=p+Y*130+d*33,b=base+d*(49+8*cosf(i*6))+Y*(170+i*14);
            Paint wood=i%2?honey:maple;
            g.rod(base,b,9,wood,10);
            Scope s(g,Frame{b}.turn(Y,a).turn(X,.3f));
            if(i%2){
                box({0,32,0},{66,105,14},6,wood);
                for(float x:{-15.f,0.f,15.f})box({x,39,7},{4,54,1},0,oak);
            }else g.oval({0,18,0},{34,53,13},wood,16,10);
        }
    }
    void sink(){
        box({584,612,-2020},{692,365,555},2,sage);
        cupboard({580,442,-1730},686,745);
        box({581,845,-1709},{686,70,42},5,mint);
        box({580,878,-2246},{710,44,108},4,putty);
        box({580,878,-1741},{710,44,122},4,putty);
        box({267,878,-1997},{84,44,392},5,putty);
        box({795,878,-1997},{280,44,392},5,putty);
        // Stainless inset. The lip sits just proud of the stone.
        box({480,818,-1997},{352,12,400},6,nickel);
        V drain={467,824,-2075};
        cylinder(drain,43,3.3f,iron,25);
        band(drain+Y*2,42,2,nickel,27,6);
        cylinder(drain+Y*3,33,1.4f,nickel,25);
        for(int i=0;i<9;i++){
            float a=tau*i/9.f;
            cylinder(drain+V{21*sinf(a),4,21*cosf(a)},4,1,carbon,9,.35f);
        }
        cylinder(drain+Y*4,8,6,iron,12,1);
        {
            Scope sponge(g,Frame{{444,900,-1747}}.turn(Y,.118f));
            box({0,4,0},{116,9,74},4,Paint(0x3e7872,VELVET,.83f),2);
            box({0,20,0},{119,26,76},9,Paint(0xe8b649,CLOTH,.73f),3);
            Dice d{27563};
            for(int j=0;j<73;j++){
                float x=47*d.sym(),z=27*d.sym(),w=d.range(1,2.35f);
                g.oval({x,32.7f,z},{w,.42f,w*.71f},Paint(0xcb943a,MATTE),6,4);
            }
        }
        for(float s:{-1.f,1.f}){
            box({480+s*175,858,-1997},{10,91,404},4,nickel);
            box({480,858,-1997+194*s},{352,88,11},4,nickel);
        }
        cylinder({458,900,-2225},26,65,nickel);
        g.curve({Q{458,950,-2225,14},Q{458,1140,-2225,14},Q{458,1193,-2197,14},Q{458,1215,-2145,14},Q{458,1197,-2072,14},Q{458,1135,-2054,16}},nickel,25,14);
        cylinder({458,1126,-2054},18,27,iron);
        band({458,906,-2225},28,3,nickel);
        band({458,957,-2225},25,2,iron);
        band({458,1134,-2054},18,2,nickel);
        g.rod({459,955,-2225},{515,1040,-2225},7,iron);
        g.oval({515,1040,-2225},vec(7),nickel,11,7);
        g.oval({473,972,-2220},{5,5,2},coral,9,6);
        bottle({320,900,-2217},39,159,teal);
        tools({806,900,-2201});
        Scope board(g,Frame{{776,909,-1916}}.turn(Y,-.086f));
        box({0,0,0},{241,18,209},8,maple,2);
        for(float s:{-1.f,1.f}){
            box({0,8,92*s},{217,2.4f,2.1f},1,oak);
            box({109*s,8,0},{2.1f,2.4f,183},1,oak);
        }
    }
    void towel(){
        // A cotton tea towel folded over the brass oven rail. Broad
        // stripes and fine hems are woven into the same sagging surface.
        Scope cloth(g,Frame{{1361,703,-1658}});
        auto cream=Paint(0xe8dbbd,CLOTH,.72f);
        auto thread=Paint(0x407772,CLOTH,.74f);
        auto pos=[](float u,float v){
            float fall=ss(.11f,.95f,fabsf(v)),phase=u*12.48f+.25f*v;
            float arc=std::clamp(16*v,-1.57f,1.57f);
            float x=232*(u-.5f)*(1+.061f*fall)+fall*(1+7*v);
            float h=v<0?233.f:293.f;
            float y=12*cosf(arc)-h*std::max(0.f,fabsf(v)-.098f)
                     +fall*(5*sinf(phase-.58f)+9*(u-.5f));
            float z=12*sinf(arc)+3.45f*fall+fall*(5.42f*sinf(phase)+3.7f*sinf(22*u+v));
            return V{x,y,z};
        };
        for(float side:{-1.f,1.f}){
            g.patch(43,48,[&](float u,float t){
                float v=side*t;
                bool stripe=(t>.8124f&&t<.896f)||(t>.7499f&&t<.771f)||u>.936f||u<.064f;
                return Vertex(pos(u,v),stripe?thread:cream,Q{u*232,v*293,0,0});
            },false,-side);
            g.tube(44,6,[&](float u){return four(pos(u,side),2.11f);},cream,Y);
            for(float u:{0.f,1.f})
                g.tube(29,6,[&](float t){return four(pos(u,side*t),1.82f);},thread,X);
        }
    }
    void range(){
        box({1270,453,-2010},{649,885,567},9,mint);
        box({1270,294,-1714},{631,484,56},12,carbon);
        box({1270,275,-1680},{534,329,23},10,night);
        box({1270,606,-1707},{627,189,49},7,mint);handle({1270,703,-1689},false,494);
        towel();
        box({1270,804,-1698},{642,118,27},4,sage);
        for(int i=0;i<5;i++){
            V p={1047.f+i*111,811,-1686};stud(p,37,11,brass);stud(p+Z*9,32,29,carbon);
            box(p+V{0,18,39},{4,20,3},1,putty);
            for(int k=-3;k<=3;k++){
                float a=.409f*k;
                stud(p+V{44*sinf(a),44*cosf(a),2},k?1.22f:2.3f,1.3f,putty,8);
            }
        }
        box({1270,901,-1994},{660,41,630},10,carbon);
        for(int i=0;i<2;i++)for(int j=0;j<2;j++){
            float x=i==0?1270.f:1492.f;
            if(i==0&&j==1)x=1112;
            V p={x,922,-1850.f-j*294};
            float r=i?74:106;
            cylinder(p,r*.67f,19,iron,26,5);
            band(p+Y*15,r*.81f,7,iron,28);
            for(int k=0;k<6;k++){
                V d={sinf(k*pi/3),0,cosf(k*pi/3)};
                g.rod(p+d*r*.4f+Y*27,p+d*r+Y*27,7,carbon,8);
            }
        }
        Fittings(g).extractor();
    }
    // A corner relaxes away from the enamel. Keep both contacts with
    // the magnets flat, then curl the bottom edge and a bent page tip.
    void pinned(V p,float w,float h,Page page,float yaw){
        Scope s(g,Frame{p}.turn(Z,yaw));
        bool school=page==SCHOOL,picture=page==SKETCH||page==YEARBOOK;
        float thick=school?.29f:picture?.57f:.42f;
        auto point=[&](float u,float v){
            float t=1-v;
            float wave=.43f+.23f*cosf(u*8.43f+v*6.f)+.24f*cosf(u*16.72f-v*2.13f);
            float dogear=ramp(.816f,1.f,1.f-.77f*u-v);
            float loose=ss(.07f,.38f,t);
            float draft=school?3.7f:picture?1.1f:2.5f;
            float z=loose*(draft*(wave+t*t*(.5f+sq(2*u-1)))+h*.037f*sq(dogear));
            z+=(.699f*bell((u-.48f)/.25f)+.47f*bell((u-.93f)/.051f))*ss(.21f,0,t);
            float y=(v-.5f)*h+1.7f*sq(dogear)-.31f*sinf(3.211f*u)*t;
            return V{(u-.5f)*w+sq(dogear),y,z};
        };
        auto stock=Paint(0xf4e3c9,PAPER,.73f);
        g.patch(27,31,[&](float u,float v){
            V q=point(u,v);
            float dark=1;
            for(float sign:{-1.f,1.f}){
                float x=w*(u-.5f-sign*.382f),y=h*(v-.916f);
                dark-=.295f*bell(x/17,y/17)+.209f*bell((x-3)/16,(y+7)/17);
            }
            return Vertex(q,Paint(0xffffff,PRINT,picture?.367f:.68f).tint(dark),paperUV(page,u,v));
        });
        g.patch(27,31,[&](float u,float v){return Vertex(point(u,v)-Z*thick,stock);},false,-1);
        for(int i=0;i<4;i++)g.patch(i%2?31:27,1,[&](float a,float v){
            V edge=i==0?point(a,0):i==1?point(1,a):i==2?point(1-a,1):point(0,1-a);
            return Vertex(edge-Z*(thick*v),stock);
        });
        for(float sign:{-1.f,1.f}){
            V a=point(.5f+sign*.382f,.916f);
            float r=std::min(15.1f,.136f*h);
            Paint dye=sign<0?coral:teal;
            if(page==POSTCARD&&sign>0)dye=sage;
            if(page==CRAYON&&sign<0)dye=ochre;
            if(page==SKETCH||page==YEARBOOK)dye=sign<0?ochre:coral;
            Scope button(g,Frame{a}.turn(X,pi*.5f));
            cylinder({},r*.816f,3.86f,iron,28);
            spin({},{{0,2},{.78f*r,2},{r-1,3},{r,4.57f},{r,10.1f},
                     {r-.61f,11.4f},{r-2.1f,12.6f},{r-4,13},{0,13.9f}},dye,36);
            band({0,4.7f,0},r,.41f,dye.tint(1.089f),32,6);
            if(school&&sign>0){
                // A tiny brass star in the green magnet.
                studStar(r*.57f);
            }
        }
    }
    void studStar(float r){
        for(int i=0;i<5;i++){
            float t=tau*i/5;
            V axis={-sinf(t),0,-cosf(t)};
            V a=Y*14;
            V b=axis*r+Y*13.61f;
            g.curve({four(a,2.83f),four(mix(a,b,.52f),1.71f),four(b,.325f)},brass,7,6,Y,.33f);
        }
    }
    void refrigerator(){
        box({1950,936,-2087},{668,1855,410},32,putty,2);
        box({1950,656,-1917},{668,1292,437},30,putty,2);
        for(float x:{1648.f,2252.f})box({x,1571,-1825},{65,536,266},24,putty,2);
        box({1950,1829,-1843},{668,69,305},24,putty,2);
        box({1950,662,-1678},{653,1246,124},37,putty,3);
        box({1950,1284,-1704},{598,9,74},4,walnut);
        pinned({1900,1123,-1615.51f},211,297,SCHOOL,-.03);
        pinned({2122,1202,-1615.24f},122,94,POSTCARD,.21);
        pinned({2054,814,-1615.36f},216,263,CRAYON,-.13);
        pinned({1835,765,-1615.22f},137,163,SKETCH,.15);
        for(float y:{795.f,1153.f})stud({1687,y,-1620},20,61,brass);
        g.rod({1687,767,-1568},{1687,1171,-1568},13,brass);
        for(float y:{770.f,1171.f})g.oval({1687,y,-1568},vec(13),brass,12,7);
        // Ada's other treasures are on the side facing the breakfast table.
        {
            Scope side(g,Frame{{1610,1270,-1970}}.turn(Y,-pi*.5f));
            pinned({0,35,0},272,247,CRAYON,.085);
            pinned({-30,317,0},188,139,POSTCARD,-.14f);
        }
        box({1950,1571,-1878},{581,504,65},11,white);
        for(float y:{1335.f,1797.f})box({1950,y,-1763},{568,46,193},6,white);
        box({1950,1768,-1754},{496,10,63},4,Paint(0xc3ecff,LAMP,2.61));
        for(int i=0;i<12;i++)box({1719.f+i*42,1694,-1842},{26,9,6},2,iron);
        for(float y:{1369.f,1562.f}){
            box({1950,y,-1754},{558,11,181},4,white);
            box({1950,y,-1666},{556,18,11},4,nickel);
            for(int i=0;i<17;i++){
                float x=1702.f+i*31;
                g.rod({x,y+7,-1841},{x,y+7,-1671},2.4,nickel,6);
            }
        }
        auto package=[&](float x,float y,float w,float h,float angle,Paint m,Page label){
            Scope s(g,Frame{{x,y,-1757}}.turn(Y,angle));
            box({0,h*.5f,0},{w,h,109},5,m);
            card({0,h*.5f,55},w-4,h-4,label);
        };
        package(1778,1571,143,175,-.098f,ochre,WAFFLES);
        package(1919,1571,109,151,.078f,coral,BERRIES);
        package(2062,1571,161,172,-.115f,teal,PEAS);
        package(2164,1377,116,163,.065f,coral,BERRIES);
        package(2042,1377,104,142,-.032f,teal,PEAS);
        for(int i=0;i<3;i++){
            float x=1789+i*8.f,y=1378.f+i*47;
            box({x,y+21,-1757},{181,41,127},17,white,2);
            box({x,y+39,-1757},{189,14,135},5,i==2?teal:coral);
        }
        spin({1932,1379,-1752},{{0,0},{44,0},{51,121},{0,121}},mint);
        cylinder({1932,1494,-1752},54,19,white);
        band({1932,1460,-1752},49,3,linen);
        spin({1891,1863,-1993},{{0,0},{113,0},{187,70},{201,144},{196,148},{187,134},{0,29}},crock,40);
        band({1891,1988,-1993},195,5,white);
        herbJar({2154,1863,-2004},78,173,white);
    }
    void freezer(float angle){
        Scope hinge(g,freezerHinge(angle));
        box({-315,1582,70},{656,544,76},30,putty,3);
        box({-323,1574,24},{579,462,25},11,white);
        for(float y:{1381.f,1574.f}){
            box({-323,y,2},{506,67,57},15,white);
            box({-323,y,-31},{474,7,9},3,nickel);
            for(int i=0;i<5;i++){
                float x=-520.f+99*i;
                box({x,y+58,-2},{81,64+24*cosf(x),56},16,i%2?ochre:coral);
            }
        }
        pinned({-222,1607,108.6f},167,242,CALENDAR,-.097f);
        pinned({-457,1558,108.7f},140,173,YEARBOOK,.14f);
        for(float y:{1401.f,1707.f})stud({-577,y,103},20,61,brass);
        g.rod({-577,1381,158},{-577,1728,158},13,brass);
        for(float y:{1381.f,1728.f})g.oval({-577,y,158},vec(13),brass,12,7);
    }
    void kitchen(){
        box({940,105,-2007},{1392,207,534},1,walnut);
        Fittings(g).tiles({900,1320,-2289},12,8,119);
        cupboard({578,2126,-1943},691,541,true);
        cupboard({1270,2082,-1943},669,636,true);
        Fittings(g).tins();
        sink();range();refrigerator();
    }

    void casement(float open){
        Scope hinge(g,Frame{{-1045,938,-2304}}.turn(Y,open*1.07f));
        for(float y:{15.f,880.f})box({297,y,0},{591,29,46},3,night);
        for(float x:{17.f,577.f})box({x,449,0},{28,861,46},3,night);
        handle({577,415,25},true,122);
    }
    void window(){
        mount.ledge=g.v.size();
        box({-750,891,-2235},{1966,46,247},8,putty);
        box({-750,849,-2287},{1886,54,73},4,putty);
        for(float x:{-1650.f,-1050.f,-450.f,150.f})
            box({x,1608,-2311},{60,1404,106},3,night);
        for(float y:{929.f,1861.f,2285.f})
            box({-750,y,-2312},{1804,52,99},4,night);
        box({-750,2263,-2209},{1946,182,252},9,blue);
        box({-750,2177,-2212},{1831,57,94},5,carbon);
        for(int i=0;i<5;i++)box({-750,2166-i*23.f,-2226},{1810,17,71},3,iron);
        WindowWall(g).trim();
        mount.pots[0]=g.v.size();
        plant({-1457,914,-2198},1.09,1,74);
        mount.pots[1]=g.v.size();
        plant({-1250,914,-2195},.72);
        mount.pots[2]=g.v.size();
        plant({-221,914,-2184},.8,2,39);
        mount.pots[3]=g.v.size();
        plant({-5,914,-2197},.7,1,268);
        mount.appliance=g.v.size();
        WindowWall(g).radiator();
        mount.end=g.v.size();
        Skyline(g).build();
    }
    void door(float open){
        // The apartment is reversed from the camera side of the set.
        Scope hinge(g,entranceHinge(open));
        box({450,1025,-28},{899,2046,55},6,terracotta);
        panel({450,1444,1},677,863,34,terracotta);
        panel({450,474,1},677,684,34,terracotta);
        stud({450,1463,23},14,13,brass);stud({450,1463,36},8,2,night);
        for(float y:{917.f,1159.f}){
            stud({802,y,0},43,28,iron);
            stud({802,y,27},29,24,brass);
            stud({802,y,-55},43,28,iron);
            stud({802,y,-82},29,24,brass);
        }
        g.curve({Q{802,917,31,17},Q{802,917,69,15},Q{781,917,81,13},Q{668,917,81,13}},carbon,16,11);
        g.curve({Q{802,917,-86,17},Q{802,917,-127,15},Q{781,917,-139,13},Q{668,917,-139,13}},carbon,16,11);
        box({206,1985,21},{301,73,51},9,iron);
        g.rod({185,2010,52},{191,2052,112},8,iron);
        g.rod({191,2052,112},{380,2057,44},8,iron);
        for(float y:{211.f,1037.f,1830.f})cylinder({9,y,3},14,132,iron,13,3);
    }
    void jacket(V p,float scale,bool yellow){
        Frame f{p,X*scale,Y*scale,Z*scale};Scope local(g,f.turn(Z,yellow?.057f:-.025f));
        Paint m(yellow?0xdf9627:0x777446,CLOTH,.7f);
        auto seam=[](float u,float v){
            float a=u*tau;
            float fold=7*sinf(9*a+v*2)+2*sinf(14*a-v*7);
            float width=profile((const P[]){{0,164},{.21f,152},{.73f,128},{.92f,142},{1,42}},v);
            V pos={(width+fold)*sinf(a),-864+815*v+15*sinf(a*3+v),cosf(a)*(62+fold)+45};
            float crease=bell((v-.35f)/.32f);
            pos.z+=sinf(a*7+3*v)*7+crease*5.34f*sinf(27*v+3*cosf(a*2.9f));
            return pos;
        };
        g.patch(68,35,[&](float u,float v){
            return Vertex(seam(u,v),m,Q{u*tau*114,v*815,0,0});
        },true);
        g.tube(64,8,[&](float t){return four(seam(t,.015f),3.71f);},m.tint(.88f),Y);
        g.tube(32,8,[&](float t){return four(seam(.021f,.023f+t*.791f)+Z*4,3.16f);},m.tint(.84f),X);
        g.curve({Q{-41,-51,58,8},Q{-35,23,26,9},Q{0,41,-12,9},Q{49,22,23,8},
                 Q{66,-62,39,8}},m.tint(.68f),18,8,Y,.49f);
        for(float side:{-1.f,1.f}){
            g.curve({Q{side*49,-53,49,47},Q{side*129,-133,49,59},Q{side*178,-374,64,50},Q{side*195,-677,103,49}},m,19,13);
            g.curve({Q{side*191,-639,97,51},Q{side*195,-677,103,51}},m.tint(.85f),3,13);
            g.curve({Q{side*9,-10,52,38},Q{side*89,-88,87,40},Q{side*11,-251,116,21}},m.tint(1.1f),19,9,X,.51);
            // Cotton cuff welt and flap pockets. Both pockets follow the
            // folded coat instead of sitting on a separate flat card.
            g.curve({Q{side*169,-640,144,3},Q{side*194,-641,148,3},Q{side*221,-638,141,3}},m.tint(1.19f),9,6);
            auto pocket=[&](float u,float v){
                float a=side*(.227f+.727f*u);
                V pos=seam(a/tau,.196f+.151f*v-.015f*u);
                pos.z+=6.63f+9*sinf(pi*u)*sinf(pi*v);
                return pos;
            };
            g.patch(12,11,[&](float u,float v){return Vertex(pocket(u,v),m.tint(.97f));},false,side);
            for(float v:{0.f,.93f,1.f})g.tube(14,7,[&](float u){return four(pocket(u,v),v==1?5.4f:2.16f);},m.tint(.78f));
            for(float u:{0.f,1.f})g.tube(12,6,[&](float v){return four(pocket(u,v),2.1f);},m.tint(.85f),X);
        }
        for(int j=0;j<5;j++){
            auto p=seam(0,.699f-j*.109f);
            stud(p,14,8,walnut,14);stud(p+8*Z,11,2,oak,15);
            for(float x:{-3.f,3.f})for(float y:{-3.f,3.f})stud(p+V{x,y,10},1.75f,.3f,ink,7);
            g.rod(p+V{-4,-3,11},p+V{4,3,11},1,linen,7);
        }
        if(yellow)g.oval({0,-42,46},{103,77,47},m,22,11);
    }
    void entry(){
        Dressing(g).corridor();
        Dressing(g).hooks();
        for(float x:{-475.f,475.f})box({x,1059,16},{85,2110,66},6,putty);
        box({0,2078,19},{1038,79,67},6,putty);
        box({1142,1741,37},{1081,155,71},9,oak);
        for(int i=0;i<5;i++){
            float x=694+i*220;
            stud({x,1741,67},21,77,brass);
            g.oval({x,1741,148},vec(28),honey,13,7);
        }
        jacket({864,1730,110},1.08f,false);
        jacket({1245,1735,140},.785f,true);
        g.curve({Q{1500,1085,267,63},Q{1534,1661,228,59},Q{1569,1751,185,56},Q{1627,1628,197,59},Q{1598,937,263,58}},Paint(0x9b3b3a,CLOTH),29,12,X,.36);
        for(int side=0;side<2;side++){
            V q=side?V{1598,937,263}:V{1500,1085,267};
            auto dye=Paint(0x873635,CLOTH);
            for(int k=0;k<13;k++){
                float x=(k-6)*8.2f;
                V tip=q+V{x,6,11-6*sq(x/53.f)};
                g.curve({four(tip,3.5f),four(tip+V{2,-21,1},3.4f),
                         four(tip+V{4*sinf(k*4.238f),-53-6*sinf(k*6.77f),4},2.4f)},dye,7,6,Z);
            }
            g.oval(q,{side?58.f:63.f,7,22},dye,16,6);
        }
        box({1175,436,199},{1120,61,376},15,honey,2);
        for(float x:{683.f,1662.f})for(float z:{79.f,323.f})box({x,213,z},{54,426,49},6,oak);
        box({1160,118,202},{1036,48,335},8,honey);
        box({92,7,413},{918,11,476},3,Paint(0x965737,CLOTH));
        for(int k=0;k<2;k++){
            V p={1422.f+148*k,166,258};
            g.oval(p,{47,32,99},carbon,17,9);
            g.oval(p+Z*11-Y*16,{49,14,103},putty,18,10);
        }
        // Muted common hallway past the door.
        box({0,1192,-2010},{5810,2684,75},1,Paint(0x977766,WALL));
        box({0,401,-1956},{5784,820,58},2,Paint(0x523938,WALL));
        box({0,811,-1912},{5788,42,54},6,oak);
        box({0,-47,-1048},{5700,78,2191},2,walnut);
        panel({-614,1014,-1886},943,2028,66,oak);stud({-252,918,-1856},44,67,brass);
        for(float x:{182.f,1488.f}){
            box({x,1702,-1921},{113,276,101},12,iron);
            cylinder({x,1577,-1858},82,243,Paint(0xffc37f,LAMP,4.8),24,5);
            for(int k=0;k<3;k++)band({x,1579+k*123.f,-1856},83,6,brass);
        }
    }

    void hall(){
        Dressing(g).family();
        for(float x:{-479.f,479.f})box({x,1042,11},{71,2088,45},5,putty);
        box({0,2073,11},{1028,61,45},5,putty);
        box({0,1231,-2803},{2582,2655,116},2,blue);
        box({0,-53,-1420},{2562,92,2892},0,floor);
        box({-681,1223,-1392},{53,2572,2851},0,plaster);
        box({718,1223,-1392},{53,2572,2851},0,dusk);
        box({0,67,-2716},{1340,136,41},3,putty);
        panel({134,1008,-2689},857,2017,54,Paint(0x617a75,GLAZE));
        Dressing(g).bedroom();
        stud({455,912,-2644},37,52,brass);
        for(int i=0;i<11;i++){
            V o={-641,1513+145*sinf(i*.65f),-186.f-211*i};
            g.oval(o,vec(16),Paint(0xffba68,LAMP,3.15f),9,6);
            if(i<10)g.rod(o,o+V{0,145*(sinf((i+1)*.65f)-sinf(i*.65f)),-211},2,carbon,6);
        }
        box({-631,1110,12},{92,148,17},7,putty);
        box({-631,1110,21},{43,66,5},1,iron);
        for(float h:{1056.f,1165.f})stud({-631,h,20},3,3,iron);
        // Sideboard and the kettle's neighbouring jars.
        {
            Scope s(g,Frame{{-1506,0,0}});
            Fittings(g).tiles({0,1259,2},10,6,121);
            cupboard({0,443,383},1211,797);
            box({0,875,209},{1247,58,431},12,putty);
            box({0,1514,119},{1190,56,252},7,honey);
            box({0,1821,119},{1190,45,252},7,honey);
            // Slim brass brackets: a plate on the wall, an arm under the board and a curved stay between them.
            for(float x:{-453.f,453.f})for(float y:{1486.f,1798.5f}){
                box({x,y-62,12},{25,124,6},2.5f,brass);
                box({x,y-5,92},{19,8,164},3,brass);
                V last{x,y-112,17};
                for(int k=1;k<=9;k++){
                    float a=k/9.f*pi/2;V next{x,y-112+101*sinf(a),17+127*(1-cosf(a))};
                    g.rod(last,next,5.2f,brass,10);last=next;
                }
                for(float h:{18.f,107.f})stud({x,y-h,16},4,3,brass);
            }
            for(int j=0;j<5;j++){
                herbJar({-385.f+j*163,1541,105},63,136+39*sinf(j*4),j%4==3?teal:white);
            }
            for(int j=0;j<3;j++){
                bottle({-432.f+j*108,904,146+j*42.f},47,248+29*cosf(j),j==1?crock:sage);
                herbJar({64+j*148.f,904,141},66,148+41*sinf(j*3.f+.84f),j==0?teal:putty);
            }
            plant({-203,1846,135},1.07,2);
            Dressing(g).books({-30,1846,113},12);
            box({0,1484,204},{973,10,35},3,Paint(0xffb872,LAMP,4.35));
            tools({-52,904,248});
        }
        {
            Scope s(g,Frame{{1103,0,0}});
            panel({0,1450,40},704,860,53,honey);
            // Linen mount, fine brass inner bead and a stepped fillet.
            box({0,1450,56},{599,754,3},1,linen);
            for(float s:{-1.f,1.f}){
                box({0,1450+s*378,64},{604,9,12},2,walnut);
                box({0,1450+s*374,67},{594,2,5},.93f,brass);
                box({s*300,1450,64},{9,748,12},2,walnut);
                box({s*296,1450,67},{2,748,5},.93f,brass);
                box({0,1450+s*423,63},{701,7,6},2,oak);
                box({s*346,1450,63},{7,840,6},2,oak);
            }
            card({0,1450,58},574,732,INLET);
            box({0,438,77},{879,49,166},7,oak);
            plant({171,465,121},1.32,2,42);
        }
    }
    void shell(){
        Fittings(g).cornice();
        // Close the long walls, ceiling and floor all the way to the settee.
        box({0,2643,1158},{4823,91,7211},1,Paint(0xc3b098,WALL));
        box({0,-58,1158},{5167,111,7211},0,floor);
        box({-1878,1300,-2352},{458,2600,104},0,blue);
        box({1236,1300,-2352},{2176,2600,104},0,blue);
        mount.wall=g.v.size();
        box({-751,449,-2352},{1805,902,104},0,blue);
        box({-751,2448,-2352},{1805,305,104},0,blue);
        mount.skirt=g.v.size();
        box({-220,68,-2283},{3731,133,52},5,putty);
        mount.board=g.v.size();
        box({100,1300,4771},{4620,3038,111},0,blue);
        for(float sign:{-1.f,1.f}){
            float x=sign>0?2350:-2150;
            float z=sign>0?-700:-750;
            box({x,1300,(z-450-2300)/2},{101,2600,2300+z-450},0,plaster);
            if(sign<0)box({x,1300,(z+450+4716)/2},{101,2600,4716-z-450},0,plaster);
            else{
                // From the entry to the reveal of the second sash.
                box({x,1300,1137.5f},{101,2600,2775},0,plaster);
                box({x,1300,4420.5f},{101,2600,591},0,blue);
                box({x,419,3325},{101,838,1600},0,blue);
                box({x,2418,3325},{101,364,1600},0,blue);
            }
            box({x,2328,z},{101,549,911},0,plaster);
            box({x-sign*58,57,2228},{36,119,4941},4,putty);
            box({x-sign*58,2518,1168},{38,89,7071},4,blue);
        }
        {
            Scope mat(g,Frame{{0,0,23}}.turn(Y,.02f));
            box({0,0,0},{2217,7,1790},3,Paint(0xaa573f,CLOTH));
            for(float s:{-1.f,1.f}){
                for(float x:{1031.f,1050.f})box({s*x,3.8f,0},{7,.48f,1664},0,linen);
                for(float z:{811.f,831.f})box({0,3.8f,z*s},{2105,.48f,7},0,linen);
            }
        }
    }
    void environment(){
        shell();window();kitchen();
        Dressing(g).lounge();
        Parlour(g).build();
        Listening(g).cabinet();Listening(g).green();
        {
            Scope s(g,Frame{{2300,0,-700}}.turn(Y,-pi*.5f));entry();
        }
        {
            Scope s(g,Frame{{-2100,0,-750}}.turn(Y,pi*.5f));hall();
        }
    }
    void openings(const Action& a,bool casementInPlace=true){
        door(a.door);
        // Separate the moving freezer from the range hood's local
        // reflection and from the deeper pool of the front-door light.
        size_t start=g.v.size();
        freezer(a.freezer);
        for(size_t i=start;i<g.v.size();i++)g.v[i].p.w+=64;
        if(casementInPlace)casement(a.window);
        {
            Scope switchPlate(g,wallSwitch(a.lamp));
            box({},{38,61,12},4,white);
            box({0,22,6.4f},{14,2,1},0,sage);
        }
        Scope entry(g,Frame{{2300,0,-700}}.turn(Y,-pi*.5f));
        Dressing(g).dial({1123,2089,0},a.clock);
        if(a.clock>20||a.clock<6.34f)Satchel(g).hanging();
    }
};
} // namespace jf
